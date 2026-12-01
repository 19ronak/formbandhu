import 'dotenv/config';
import express from 'express';
import JSZip from 'jszip';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  AiServiceError,
  analyzePhysicalFormWithAi,
  classifyDocumentWithAi,
  getAiConfig,
  getAiErrorLocalizedMessage,
} from './server/ai.ts';
import {
  clearSessionCookie,
  createSession,
  extractTokenFromRequest,
  rateLimit,
  requireAdmin,
  requireAuth,
  setSessionCookie,
  sha256Hex,
  type AuthedRequest,
} from './server/auth.ts';
import {
  db,
  hashPassword,
  initDatabase,
  logAuditEvent,
  seedDemoApplicationForUser,
  UPLOAD_DIR,
  verifyPassword,
} from './server/db.ts';
import { getRequestLang, pickMsg, SERVER_MESSAGES } from './server/i18n.ts';
import {
  evaluateConditions,
  findDocumentSlotByRequirementId,
  inspectUploadedFile,
  resolveDocumentSlots,
  validateApplicationData,
  validateProfileInput,
  validateRequiredDocuments,
  validateTestPortalFields,
  verifyDocumentCategory,
} from './server/validation.ts';
import { hasDangerousScriptContent, isValidPersonName } from './src/lib/engine.ts';
import type { ServiceTemplateSchema } from './src/types/template.ts';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (preserve iframe embedding compatibility)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Restricted CORS for Chrome Extension calling /api/transfers/redeem from extension context
app.use('/api/transfers/redeem', (req, res, next) => {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (origin && (origin.startsWith('chrome-extension://') || (host && origin.endsWith(host)))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max per file
});

const physicalFormUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function getUserPayload(userId: string) {
  const row = db
    .prepare(
      `
      SELECT u.id, u.email, u.full_name, u.role, u.email_verified, u.preferred_language, u.is_demo_account,
             p.dob, p.phone, p.district, p.taluka, p.address_line, p.education_level
      FROM users u
      LEFT JOIN user_profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `,
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    preferredLanguage: row.preferred_language,
    isDemoAccount: Boolean(row.is_demo_account),
    dob: row.dob ?? '',
    phone: row.phone ?? '',
    district: row.district ?? '',
    taluka: row.taluka ?? '',
    addressLine: row.address_line ?? '',
    educationLevel: row.education_level ?? '',
  };
}

function getTemplateSchema(templateId: string, version?: number): ServiceTemplateSchema | null {
  const row = version
    ? (db
        .prepare(
          `SELECT tv.schema_json, st.status FROM template_versions tv
           JOIN service_templates st ON st.id = tv.template_id
           WHERE tv.template_id = ? AND tv.version = ?`,
        )
        .get(templateId, version) as { schema_json: string; status: string } | undefined)
    : (db
        .prepare(
          `SELECT tv.schema_json, st.status FROM service_templates st
           JOIN template_versions tv ON tv.template_id = st.id AND tv.version = st.active_version
           WHERE st.id = ?`,
        )
        .get(templateId) as { schema_json: string; status: string } | undefined);

  if (!row) return null;
  const parsed = JSON.parse(row.schema_json) as ServiceTemplateSchema;
  parsed.status = row.status as ServiceTemplateSchema['status'];
  return parsed;
}

function generateTransferCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `FB-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', rateLimit('auth-register', 15, 15 * 60 * 1000), (req, res) => {
  const reqLang = getRequestLang(req);
  const { email, password, fullName, preferredLanguage } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || typeof fullName !== 'string') {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.authRequiredFields, reqLang) });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim();
  const lang = preferredLanguage === 'hi' || preferredLanguage === 'mr' ? preferredLanguage : reqLang;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 150) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.invalidEmail, lang) });
    return;
  }
  if (cleanName.length < 2 || cleanName.length > 100 || !isValidPersonName(cleanName)) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.invalidName, lang) });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.passwordTooShort, lang) });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: pickMsg(SERVER_MESSAGES.emailExists, lang) });
    return;
  }

  const userId = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(password);

  // Role is strictly forced to 'applicant' — never read from client payload
  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, role, email_verified, preferred_language, is_demo_account, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'applicant', 0, ?, 0, ?, ?)
  `).run(userId, cleanEmail, passwordHash, cleanName, lang, now, now);

  db.prepare(`
    INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)
  `).run(userId, now);

  const session = createSession(userId);
  setSessionCookie(req, res, session.token);

  logAuditEvent({ userId, actorRole: 'applicant', eventType: 'USER_REGISTERED', resourceType: 'user', resourceId: userId });

  res.status(201).json({
    token: session.token,
    user: getUserPayload(userId),
  });
});

app.post('/api/auth/login', rateLimit('auth-login', 20, 15 * 60 * 1000), (req, res) => {
  const reqLang = getRequestLang(req);
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.authLoginRequired, reqLang) });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const userRow = db
    .prepare('SELECT id, password_hash, role FROM users WHERE email = ?')
    .get(cleanEmail) as { id: string; password_hash: string; role: string } | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: pickMsg(SERVER_MESSAGES.invalidCredentials, reqLang) });
    return;
  }

  const session = createSession(userRow.id);
  setSessionCookie(req, res, session.token);
  logAuditEvent({ userId: userRow.id, actorRole: userRow.role, eventType: 'USER_LOGIN', resourceType: 'user', resourceId: userRow.id });

  res.json({
    token: session.token,
    user: getUserPayload(userRow.id),
  });
});

app.post('/api/auth/demo-login', rateLimit('auth-demo', 20, 15 * 60 * 1000), (req, res) => {
  const reqLang = getRequestLang(req);
  const demoUser = db
    .prepare('SELECT id FROM users WHERE email = ? AND is_demo_account = 1')
    .get('demo.applicant@example.test') as { id: string } | undefined;

  if (!demoUser) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.demoUnavailable, reqLang) });
    return;
  }

  const session = createSession(demoUser.id);
  setSessionCookie(req, res, session.token);
  logAuditEvent({ userId: demoUser.id, actorRole: 'applicant', eventType: 'DEMO_LOGIN', resourceType: 'user', resourceId: demoUser.id });

  res.json({
    token: session.token,
    user: getUserPayload(demoUser.id),
  });
});

app.post('/api/auth/demo-reset', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  if (!req.user?.isDemoAccount) {
    res.status(403).json({ error: pickMsg(SERVER_MESSAGES.demoResetForbidden, reqLang) });
    return;
  }

  const docs = db
    .prepare('SELECT stored_filename FROM uploaded_documents WHERE user_id = ?')
    .all(req.user.id) as { stored_filename: string }[];
  for (const d of docs) {
    const targetPath = path.resolve(UPLOAD_DIR, d.stored_filename);
    if (targetPath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }

  db.prepare('DELETE FROM applications WHERE user_id = ?').run(req.user.id);
  seedDemoApplicationForUser(req.user.id);
  logAuditEvent({ userId: req.user.id, actorRole: 'applicant', eventType: 'DEMO_RESET' });

  res.json({ ok: true, message: pickMsg(SERVER_MESSAGES.demoResetDone, reqLang) });
});

app.post('/api/auth/logout', (req, res) => {
  const { token } = extractTokenFromRequest(req);
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256Hex(token));
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: getUserPayload(req.user!.id) });
});

app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { fullName, preferredLanguage, dob, phone, district, taluka, addressLine, educationLevel } = req.body ?? {};
  const profileErr = validateProfileInput((req.body ?? {}) as Record<string, unknown>, reqLang);
  if (profileErr) {
    res.status(400).json({ error: profileErr });
    return;
  }

  const userId = req.user!.id;
  const now = new Date().toISOString();

  if (typeof fullName === 'string' && fullName.trim().length >= 2 && fullName.trim().length <= 100) {
    const lang = preferredLanguage === 'hi' || preferredLanguage === 'mr' ? preferredLanguage : req.user!.preferredLanguage;
    db.prepare('UPDATE users SET full_name = ?, preferred_language = ?, updated_at = ? WHERE id = ?').run(
      fullName.trim(),
      lang,
      now,
      userId,
    );
  } else if (preferredLanguage === 'en' || preferredLanguage === 'hi' || preferredLanguage === 'mr') {
    db.prepare('UPDATE users SET preferred_language = ?, updated_at = ? WHERE id = ?').run(preferredLanguage, now, userId);
  }

  const safeStr = (val: unknown, max = 200) => (typeof val === 'string' ? val.trim().slice(0, max) : '');

  db.prepare(`
    INSERT INTO user_profiles (user_id, dob, phone, district, taluka, address_line, education_level, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      dob = excluded.dob,
      phone = excluded.phone,
      district = excluded.district,
      taluka = excluded.taluka,
      address_line = excluded.address_line,
      education_level = excluded.education_level,
      updated_at = excluded.updated_at
  `).run(
    userId,
    safeStr(dob, 20),
    safeStr(phone, 20),
    safeStr(district, 80),
    safeStr(taluka, 80),
    safeStr(addressLine, 240),
    safeStr(educationLevel, 80),
    now,
  );

  res.json({ user: getUserPayload(userId) });
});

app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.passwordChangeRequired, reqLang) });
    return;
  }
  if (req.user!.isDemoAccount) {
    res.status(403).json({ error: pickMsg(SERVER_MESSAGES.demoPasswordLocked, reqLang) });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.newPasswordLength, reqLang) });
    return;
  }

  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user!.id) as { password_hash: string };
  if (!verifyPassword(currentPassword, row.password_hash)) {
    res.status(401).json({ error: pickMsg(SERVER_MESSAGES.currentPasswordWrong, reqLang) });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    hashPassword(newPassword),
    new Date().toISOString(),
    req.user!.id,
  );
  // Revoke all other active sessions for this user upon password rotation
  if (req.sessionTokenHash) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(req.user!.id, req.sessionTokenHash);
  }
  logAuditEvent({ userId: req.user!.id, actorRole: req.user!.role, eventType: 'PASSWORD_CHANGED' });
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', rateLimit('auth-forgot', 10, 15 * 60 * 1000), (req, res) => {
  const reqLang = getRequestLang(req);
  const { email } = req.body ?? {};
  if (typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.invalidEmail, reqLang) });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = db.prepare('SELECT id FROM users WHERE email = ? AND is_demo_account = 0').get(cleanEmail) as
    | { id: string }
    | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    db.prepare(`
      INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(crypto.randomUUID(), user.id, sha256Hex(rawToken), new Date(now + 15 * 60 * 1000).toISOString(), new Date(now).toISOString());
    logAuditEvent({ userId: user.id, eventType: 'PASSWORD_RESET_REQUESTED' });
  }

  // Never confirm account existence or expose reset tokens in unauthenticated HTTP responses
  res.json({
    ok: true,
    emailDeliveryConfigured: false,
    message: pickMsg(SERVER_MESSAGES.forgotNotice, reqLang),
  });
});

app.delete('/api/auth/account', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  if (req.user!.isDemoAccount) {
    res.status(403).json({ error: pickMsg(SERVER_MESSAGES.demoDeleteForbidden, reqLang) });
    return;
  }
  const docs = db
    .prepare('SELECT stored_filename FROM uploaded_documents WHERE user_id = ?')
    .all(req.user!.id) as { stored_filename: string }[];
  for (const d of docs) {
    const targetPath = path.resolve(UPLOAD_DIR, d.stored_filename);
    if (targetPath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.user!.id);
  clearSessionCookie(req, res);
  logAuditEvent({ userId: req.user!.id, eventType: 'ACCOUNT_DELETED' });
  res.json({ ok: true });
});

// ==================== CATALOGUE & TEMPLATE ROUTES ====================

app.get('/api/categories', (_req, res) => {
  const rows = db.prepare('SELECT * FROM service_categories ORDER BY sort_order ASC').all();
  res.json({ categories: rows });
});

app.get('/api/templates', (_req, res) => {
  const rows = db
    .prepare(
      `
      SELECT st.id, st.slug, st.category_id, st.active_version, st.status, tv.schema_json
      FROM service_templates st
      JOIN template_versions tv ON tv.template_id = st.id AND tv.version = st.active_version
      WHERE st.status = 'active'
      ORDER BY st.created_at ASC
    `,
    )
    .all() as { id: string; slug: string; category_id: string; active_version: number; status: string; schema_json: string }[];

  const templates = rows.map((r) => {
    const schema = JSON.parse(r.schema_json) as ServiceTemplateSchema;
    schema.status = r.status as ServiceTemplateSchema['status'];
    schema.version = r.active_version;
    return schema;
  });

  res.json({ templates });
});

app.get('/api/templates/:id', (req, res) => {
  const reqLang = getRequestLang(req);
  const versionParam = req.query.version ? Number(req.query.version) : undefined;
  const schema = getTemplateSchema(req.params.id, Number.isFinite(versionParam) ? versionParam : undefined);
  if (!schema) {
    res.status(404).json({
      error: pickMsg(
        {
          en: 'Service template not found.',
          hi: 'सेवा टेम्पलेट नहीं मिला।',
          mr: 'सेवा टेम्पलेट सापडले नाही.',
        },
        reqLang,
      ),
    });
    return;
  }
  res.json({ template: schema });
});

// ==================== APPLICATION CRUD & ENGINE ROUTES ====================

app.get('/api/applications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `
      SELECT id, user_id, template_id, template_version, application_type, title, status,
             form_data_json, submission_reference, portal_record_id, created_at, updated_at
      FROM applications
      WHERE user_id = ?
      ORDER BY updated_at DESC
    `,
    )
    .all(req.user!.id) as Record<string, unknown>[];

  const applications = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    templateId: r.template_id,
    templateVersion: r.template_version,
    applicationType: r.application_type,
    title: r.title,
    status: r.status,
    formData: JSON.parse(String(r.form_data_json || '{}')),
    submissionReference: r.submission_reference,
    portalRecordId: r.portal_record_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  res.json({ applications });
});

app.post('/api/applications', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { templateId, title, formData } = req.body ?? {};
  if (typeof templateId !== 'string' || !templateId.trim()) {
    res.status(400).json({
      error: pickMsg(
        {
          en: 'A valid templateId is required.',
          hi: 'मान्य templateId आवश्यक है।',
          mr: 'वैध templateId आवश्यक आहे.',
        },
        reqLang,
      ),
    });
    return;
  }

  const template = getTemplateSchema(templateId.trim());
  if (!template || template.status !== 'active') {
    res.status(404).json({
      error: pickMsg(
        {
          en: 'Selected service template is unavailable.',
          hi: 'चयनित सेवा टेम्पलेट उपलब्ध नहीं है।',
          mr: 'निवडलेले सेवा टेम्पलेट उपलब्ध नाही.',
        },
        reqLang,
      ),
    });
    return;
  }

  const cleanTitle =
    typeof title === 'string' && title.trim().length > 0
      ? title.trim().slice(0, 140)
      : template.title[reqLang] || template.title.en;
  const safeFormData = formData && typeof formData === 'object' && !Array.isArray(formData) ? formData : {};
  const id = `app-${crypto.randomBytes(6).toString('hex')}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO applications
    (id, user_id, template_id, template_version, application_type, title, status, form_data_json, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)
  `).run(
    id,
    req.user!.id,
    template.id,
    template.version,
    template.slug,
    cleanTitle,
    JSON.stringify(safeFormData),
    now,
    now,
  );

  logAuditEvent({
    userId: req.user!.id,
    actorRole: req.user!.role,
    eventType: 'APPLICATION_CREATED',
    resourceType: 'application',
    resourceId: id,
    details: { templateId: template.id, version: template.version },
  });

  res.status(201).json({
    application: {
      id,
      userId: req.user!.id,
      templateId: template.id,
      templateVersion: template.version,
      applicationType: template.slug,
      title: cleanTitle,
      status: 'draft',
      formData: safeFormData,
      submissionReference: null,
      portalRecordId: null,
      createdAt: now,
      updatedAt: now,
    },
  });
});

app.get('/api/applications/:id', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const row = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const template = getTemplateSchema(String(row.template_id), Number(row.template_version));
  const documents = db
    .prepare(
      `SELECT id, user_id, application_id, requirement_id, original_name, mime_type, size_bytes, status, verification_note, created_at
       FROM uploaded_documents WHERE application_id = ? AND user_id = ? ORDER BY created_at DESC`,
    )
    .all(req.params.id, req.user!.id) as Record<string, unknown>[];

  const transfers = db
    .prepare(
      `SELECT id, code_hint, user_id, application_id, destination_portal_id, approved_scope_json, status, expires_at, redeemed_at, created_at
       FROM transfer_requests WHERE application_id = ? AND user_id = ? ORDER BY created_at DESC`,
    )
    .all(req.params.id, req.user!.id) as Record<string, unknown>[];

  res.json({
    application: {
      id: row.id,
      userId: row.user_id,
      templateId: row.template_id,
      templateVersion: row.template_version,
      applicationType: row.application_type,
      title: row.title,
      status: row.status,
      formData: JSON.parse(String(row.form_data_json || '{}')),
      submissionReference: row.submission_reference,
      portalRecordId: row.portal_record_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
    template,
    documents: documents.map((d) => ({
      id: d.id,
      userId: d.user_id,
      applicationId: d.application_id,
      requirementId: d.requirement_id,
      originalName: d.original_name,
      mimeType: d.mime_type,
      sizeBytes: d.size_bytes,
      status: d.status,
      verificationNote: d.verification_note ? String(d.verification_note) : '',
      createdAt: d.created_at,
    })),
    transfers: transfers.map((t) => ({
      id: t.id,
      codeHint: t.code_hint,
      userId: t.user_id,
      applicationId: t.application_id,
      destinationPortalId: t.destination_portal_id,
      approvedScope: JSON.parse(String(t.approved_scope_json || '[]')),
      status: t.status,
      expiresAt: t.expires_at,
      redeemedAt: t.redeemed_at,
      createdAt: t.created_at,
    })),
  });
});

app.put('/api/applications/:id', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const existing = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!existing) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const { title, formData, status } = req.body ?? {};
  const template = getTemplateSchema(String(existing.template_id), Number(existing.template_version));
  if (!template) {
    res.status(500).json({ error: pickMsg(SERVER_MESSAGES.templateMissing, reqLang) });
    return;
  }

  const nextFormData =
    formData && typeof formData === 'object' && !Array.isArray(formData)
      ? formData
      : JSON.parse(String(existing.form_data_json || '{}'));

  const nextTitle =
    typeof title === 'string' && title.trim().length > 0
      ? title.trim().slice(0, 140)
      : String(existing.title);

  const allowedUserStatuses = new Set(['draft', 'ready_for_review', 'ready_to_transfer', 'user_reported_submitted']);
  let nextStatus = String(existing.status);
  if (typeof status === 'string' && allowedUserStatuses.has(status)) {
    if (status === 'ready_for_review' || status === 'ready_to_transfer' || status === 'user_reported_submitted') {
      const issues = validateApplicationData(template, nextFormData);
      if (issues.length > 0) {
        res.status(400).json({
          error: issues[0].message[reqLang] || pickMsg(SERVER_MESSAGES.appValidationFailed, reqLang),
          issues,
        });
        return;
      }
    }
    if (status === 'ready_to_transfer' || status === 'user_reported_submitted') {
      const uploadedDocs = db
        .prepare('SELECT requirement_id FROM uploaded_documents WHERE application_id = ? AND user_id = ?')
        .all(req.params.id, req.user!.id) as { requirement_id: string }[];
      const missingDocs = validateRequiredDocuments(
        template,
        nextFormData,
        uploadedDocs.map((d) => ({ requirementId: d.requirement_id })),
      );
      if (missingDocs.length > 0) {
        res.status(400).json({
          error: missingDocs[0].message[reqLang] || missingDocs[0].message.en,
          missingDocuments: missingDocs,
        });
        return;
      }
    }
    nextStatus = status;
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE applications SET title = ?, form_data_json = ?, status = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(nextTitle, JSON.stringify(nextFormData), nextStatus, now, req.params.id, req.user!.id);

  res.json({
    application: {
      id: existing.id,
      userId: existing.user_id,
      templateId: existing.template_id,
      templateVersion: existing.template_version,
      applicationType: existing.application_type,
      title: nextTitle,
      status: nextStatus,
      formData: nextFormData,
      submissionReference: existing.submission_reference,
      portalRecordId: existing.portal_record_id,
      createdAt: existing.created_at,
      updatedAt: now,
    },
  });
});

app.post('/api/applications/:id/verify-demo-reference', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { referenceNumber } = req.body ?? {};
  if (typeof referenceNumber !== 'string' || !referenceNumber.trim()) {
    res.status(400).json({
      error: pickMsg(
        {
          en: 'Demo reference number is required.',
          hi: 'डेमो संदर्भ संख्या आवश्यक है।',
          mr: 'डेमो संदर्भ क्रमांक आवश्यक आहे.',
        },
        reqLang,
      ),
    });
    return;
  }

  const appRow = db
    .prepare('SELECT id FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id);
  if (!appRow) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const cleanRef = referenceNumber.trim().toUpperCase();
  const portalSubmission = db
    .prepare('SELECT id, reference_number, status, submitted_at FROM test_portal_submissions WHERE reference_number = ?')
    .get(cleanRef) as { id: string; reference_number: string; status: string; submitted_at: string } | undefined;

  if (!portalSubmission) {
    res.status(404).json({
      error: pickMsg(
        {
          en: 'No submission record with that reference number exists in the Test Portal database.',
          hi: 'टेस्ट पोर्टल डेटाबेस में उस संदर्भ संख्या का कोई सबमिशन रिकॉर्ड मौजूद नहीं है।',
          mr: 'टेस्ट पोर्टल डेटाबेसमध्ये त्या संदर्भ क्रमांकाची कोणतीही सबमिशन नोंद उपलब्ध नाही.',
        },
        reqLang,
      ),
    });
    return;
  }

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE applications
    SET status = 'demo_submission_confirmed', submission_reference = ?, portal_record_id = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(portalSubmission.reference_number, portalSubmission.id, now, req.params.id, req.user!.id);

  logAuditEvent({
    userId: req.user!.id,
    actorRole: req.user!.role,
    eventType: 'DEMO_SUBMISSION_CONFIRMED',
    resourceType: 'application',
    resourceId: req.params.id,
    details: { referenceNumber: portalSubmission.reference_number },
  });

  res.json({
    ok: true,
    status: 'demo_submission_confirmed',
    submissionReference: portalSubmission.reference_number,
    portalRecordId: portalSubmission.id,
    submittedAt: portalSubmission.submitted_at,
  });
});

app.post('/api/applications/:id/verify-submission-code', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { code } = req.body ?? {};
  if (typeof code !== 'string' || !code.trim()) {
    res.status(400).json({ error: pickMsg(SERVER_MESSAGES.codeRequired, reqLang) });
    return;
  }

  const appRow = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!appRow) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const template = getTemplateSchema(String(appRow.template_id), Number(appRow.template_version));
  if (!template) {
    res.status(500).json({ error: pickMsg(SERVER_MESSAGES.templateMissing, reqLang) });
    return;
  }
  const formData = JSON.parse(String(appRow.form_data_json || '{}')) as Record<string, unknown>;
  const fieldIssues = validateApplicationData(template, formData);
  if (fieldIssues.length > 0) {
    res.status(400).json({
      error: fieldIssues[0].message[reqLang] || pickMsg(SERVER_MESSAGES.appValidationFailed, reqLang),
      issues: fieldIssues,
    });
    return;
  }
  const uploadedDocs = db
    .prepare('SELECT requirement_id FROM uploaded_documents WHERE application_id = ? AND user_id = ?')
    .all(req.params.id, req.user!.id) as { requirement_id: string }[];
  const missingDocs = validateRequiredDocuments(
    template,
    formData,
    uploadedDocs.map((d) => ({ requirementId: d.requirement_id })),
  );
  if (missingDocs.length > 0) {
    res.status(400).json({ error: missingDocs[0].message[reqLang] || missingDocs[0].message.en, missingDocuments: missingDocs });
    return;
  }

  const cleanCode = code.trim().toUpperCase();
  const codeHash = sha256Hex(cleanCode);
  const tr = db
    .prepare('SELECT * FROM transfer_requests WHERE code_hash = ? AND application_id = ? AND user_id = ?')
    .get(codeHash, req.params.id, req.user!.id) as Record<string, unknown> | undefined;

  if (!tr) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.codeNotMatched, reqLang) });
    return;
  }
  if (tr.status === 'revoked') {
    res.status(410).json({ error: pickMsg(SERVER_MESSAGES.codeRevoked, reqLang) });
    return;
  }
  if (tr.status !== 'redeemed' && (tr.status === 'expired' || new Date(String(tr.expires_at)).getTime() <= Date.now())) {
    db.prepare(`UPDATE transfer_requests SET status = 'expired' WHERE id = ?`).run(tr.id);
    res.status(410).json({ error: pickMsg(SERVER_MESSAGES.codeExpired, reqLang) });
    return;
  }

  const now = new Date().toISOString();
  if (tr.status === 'pending') {
    db.prepare(`UPDATE transfer_requests SET status = 'redeemed', redeemed_at = ? WHERE id = ?`).run(now, tr.id);
  }
  db.prepare(`
    UPDATE applications
    SET status = 'demo_submission_confirmed', submission_reference = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(cleanCode, now, req.params.id, req.user!.id);

  logAuditEvent({
    userId: req.user!.id,
    actorRole: req.user!.role,
    eventType: 'APPLICATION_RECEIPT_CONFIRMED',
    resourceType: 'application',
    resourceId: req.params.id,
    details: { submissionCode: cleanCode },
  });

  res.json({
    ok: true,
    receipt: {
      code: cleanCode,
      transferId: tr.id,
      status: 'demo_submission_confirmed',
      confirmedAt: now,
      approvedScope: JSON.parse(String(tr.approved_scope_json || '[]')),
      approvedPayload: JSON.parse(String(tr.approved_payload_json || '{}')),
    },
  });
});

app.delete('/api/applications/:id', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const existing = db
    .prepare('SELECT id FROM applications WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id);
  if (!existing) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const docs = db
    .prepare('SELECT stored_filename FROM uploaded_documents WHERE application_id = ? AND user_id = ?')
    .all(req.params.id, req.user!.id) as { stored_filename: string }[];

  for (const d of docs) {
    const targetPath = path.resolve(UPLOAD_DIR, d.stored_filename);
    if (targetPath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  }

  db.prepare('DELETE FROM applications WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  logAuditEvent({
    userId: req.user!.id,
    actorRole: req.user!.role,
    eventType: 'APPLICATION_DELETED',
    resourceType: 'application',
    resourceId: req.params.id,
  });
  res.json({ ok: true });
});

// ==================== PRIVATE DOCUMENT STORAGE ROUTES ====================

app.post(
  '/api/applications/:id/documents',
  requireAuth,
  rateLimit('doc-upload', 40, 10 * 60 * 1000),
  (req, res, next) => {
    const reqLang = getRequestLang(req);
    upload.single('file')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({ error: pickMsg(SERVER_MESSAGES.fileExceeds5Mb, reqLang) });
          return;
        }
        res.status(400).json({ error: pickMsg(SERVER_MESSAGES.invalidUploadReq, reqLang) });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res) => {
    const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
    const appRow = db
      .prepare('SELECT id, template_id, template_version, form_data_json FROM applications WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.id) as
      | { id: string; template_id: string; template_version: number; form_data_json: string }
      | undefined;
    if (!appRow) {
      res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
      return;
    }

    const file = req.file;
    const requirementId = typeof req.body?.requirementId === 'string' ? req.body.requirementId.trim() : '';
    const replaceExisting = req.body?.replace === 'true' || req.body?.replace === true;
    if (!file || !requirementId) {
      res.status(400).json({ error: pickMsg(SERVER_MESSAGES.docAndReqRequired, reqLang) });
      return;
    }

    const template = getTemplateSchema(appRow.template_id, appRow.template_version);
    if (!template) {
      res.status(500).json({ error: pickMsg(SERVER_MESSAGES.templateMissing, reqLang) });
      return;
    }

    const formData = JSON.parse(appRow.form_data_json || '{}') as Record<string, unknown>;
    const parentReqMatch = template.documentChecklist.find((d) => d.id === requirementId);
    if (parentReqMatch && evaluateConditions(parentReqMatch.showWhen, formData)) {
      const parentSlots = resolveDocumentSlots(parentReqMatch);
      if (parentSlots.length > 1) {
        res.status(400).json({
          error: pickMsg(
            {
              en: `This requirement needs ${parentSlots.length} separate documents. Upload each required document in its individual slot (${parentSlots.map((s) => s.name.en).join(', ')}).`,
              hi: `इस आवश्यकता के लिए ${parentSlots.length} अलग दस्तावेज़ चाहिए। कृपया प्रत्येक दस्तावेज़ उसके निर्धारित स्थान में अपलोड करें।`,
              mr: `या आवश्यकतेसाठी ${parentSlots.length} स्वतंत्र कागदपत्रे आवश्यक आहेत. कृपया प्रत्येक कागदपत्र त्याच्या स्वतंत्र रकान्यात अपलोड करा.`,
            },
            reqLang,
          ),
        });
        return;
      }
    }

    const slotMatch = findDocumentSlotByRequirementId(template, formData, requirementId);
    if (!slotMatch) {
      res.status(400).json({
        error: pickMsg(
          {
            en: `Invalid or inapplicable document requirement "${requirementId}" for this application.`,
            hi: `इस आवेदन के लिए दस्तावेज़ आवश्यकता "${requirementId}" अमान्य या लागू नहीं है।`,
            mr: `या अर्जासाठी कागदपत्र आवश्यकता "${requirementId}" अयोग्य किंवा लागू नाही.`,
          },
          reqLang,
        ),
      });
      return;
    }

    const { slot } = slotMatch;
    const maxFiles = slot.maxFiles ?? 1;
    const existingForReq = db
      .prepare('SELECT id, stored_filename FROM uploaded_documents WHERE application_id = ? AND user_id = ? AND requirement_id = ?')
      .all(req.params.id, req.user!.id, requirementId) as { id: string; stored_filename: string }[];

    if (!replaceExisting && existingForReq.length >= maxFiles) {
      const reqLabel = slot.name[reqLang] || slot.name.en;
      res.status(409).json({
        error: pickMsg(
          {
            en: `Only ${maxFiles} file is allowed for "${reqLabel}". Use Replace File to update it.`,
            hi: `"${reqLabel}" के लिए केवल ${maxFiles} फ़ाइल अनुमत है। इसे बदलने के लिए फ़ाइल बदलें चुनें।`,
            mr: `"${reqLabel}" साठी केवळ ${maxFiles} फाइल परवानगी आहे. अद्ययावत करण्यासाठी फाइल बदला वापरा.`,
          },
          reqLang,
        ),
      });
      return;
    }

    const inspection = await inspectUploadedFile({
      buffer: file.buffer,
      originalName: file.originalname,
      claimedMime: file.mimetype,
      allowedTypes: slot.acceptedTypes,
      maxSizeMb: slot.maxSizeMb,
      lang: reqLang,
    });
    if (!inspection.ok || !inspection.mimeType || !inspection.ext) {
      res.status(400).json({
        error:
          inspection.error ||
          pickMsg(
            {
              en: 'Document failed format and safety validation.',
              hi: 'दस्तावेज़ प्रारूप और सुरक्षा जांच में विफल रहा।',
              mr: 'कागदपत्र स्वरूप व सुरक्षा तपासणीत अयशस्वी ठरले.',
            },
            reqLang,
          ),
      });
      return;
    }

    const hasAiGateway = Boolean(getAiConfig());
    const expectedCat = slot.docCategory;
    const classifyWithAi =
      hasAiGateway && expectedCat
        ? () =>
            classifyDocumentWithAi({
              buffer: file.buffer,
              mimeType: inspection.mimeType!,
              expectedCategory: expectedCat,
              extractedPdfText: inspection.extractedPdfText,
            })
        : undefined;

    const categoryResult = await verifyDocumentCategory({
      requirement: {
        ...slotMatch.requirement,
        id: slot.slotId,
        name: slot.name,
        whyRequired: slot.whyRequired,
        acceptedTypes: slot.acceptedTypes,
        maxSizeMb: slot.maxSizeMb,
        docCategory: slot.docCategory,
        required: slot.required,
      },
      mimeType: inspection.mimeType,
      extractedPdfText: inspection.extractedPdfText,
      lang: reqLang,
      classifyWithAi,
    });
    if (!categoryResult.accepted) {
      res.status(400).json({
        error:
          categoryResult.error ||
          pickMsg(
            {
              en: 'Uploaded document does not match the required document category.',
              hi: 'अपलोड किया गया दस्तावेज़ आवश्यक दस्तावेज़ श्रेणी से मेल नहीं खाता।',
              mr: 'अपलोड केलेले कागदपत्र आवश्यक कागदपत्र प्रकाराशी जुळत नाही.',
            },
            reqLang,
          ),
      });
      return;
    }

    const extMap: Record<string, string> = {
      'application/pdf': '.pdf',
      'image/jpeg': '.jpg',
      'image/png': '.png',
    };
    const docId = `doc-${crypto.randomBytes(6).toString('hex')}`;
    const storedFilename = `${docId}${extMap[inspection.mimeType]}`;
    const targetPath = path.resolve(UPLOAD_DIR, storedFilename);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: pickMsg(SERVER_MESSAGES.invalidStoragePath, reqLang) });
      return;
    }

    // Write new validated file first, then remove old replaced file if replace=true
    fs.writeFileSync(targetPath, file.buffer);
    if (replaceExisting && existingForReq.length > 0) {
      for (const oldDoc of existingForReq) {
        const oldPath = path.resolve(UPLOAD_DIR, oldDoc.stored_filename);
        if (oldPath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
        db.prepare('DELETE FROM uploaded_documents WHERE id = ? AND user_id = ?').run(oldDoc.id, req.user!.id);
      }
    }

    const hash = crypto.createHash('sha256').update(file.buffer).digest('hex');
    const safeOriginalName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 120);
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO uploaded_documents
      (id, user_id, application_id, requirement_id, original_name, stored_filename, mime_type, size_bytes, sha256, status, verification_note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      docId,
      req.user!.id,
      req.params.id,
      requirementId,
      safeOriginalName,
      storedFilename,
      inspection.mimeType,
      file.size,
      hash,
      categoryResult.status,
      categoryResult.verificationNote,
      now,
    );

    res.status(201).json({
      document: {
        id: docId,
        userId: req.user!.id,
        applicationId: req.params.id,
        requirementId,
        originalName: safeOriginalName,
        mimeType: inspection.mimeType,
        sizeBytes: file.size,
        status: categoryResult.status,
        verificationNote: categoryResult.verificationNote,
        createdAt: now,
      },
    });
  },
);

app.get('/api/documents/:docId/download', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const doc = db
    .prepare('SELECT * FROM uploaded_documents WHERE id = ? AND user_id = ?')
    .get(req.params.docId, req.user!.id) as
    | { stored_filename: string; mime_type: string; original_name: string }
    | undefined;

  if (!doc) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.docNotFound, reqLang) });
    return;
  }

  const targetPath = path.resolve(UPLOAD_DIR, doc.stored_filename);
  if (!targetPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.docStorageMissing, reqLang) });
    return;
  }

  const cleanHeaderName = doc.original_name.replace(/["\r\n]/g, '_');
  res.setHeader('Content-Type', doc.mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${cleanHeaderName}"`);
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(targetPath);
});

app.delete('/api/documents/:docId', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const doc = db
    .prepare('SELECT id, stored_filename FROM uploaded_documents WHERE id = ? AND user_id = ?')
    .get(req.params.docId, req.user!.id) as { id: string; stored_filename: string } | undefined;

  if (!doc) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.docNotFound, reqLang) });
    return;
  }

  const targetPath = path.resolve(UPLOAD_DIR, doc.stored_filename);
  if (targetPath.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
  }
  db.prepare('DELETE FROM uploaded_documents WHERE id = ? AND user_id = ?').run(req.params.docId, req.user!.id);
  res.json({ ok: true });
});

// ==================== SECURE TRANSFER BRIDGE ROUTES ====================

app.post('/api/transfers/create', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { applicationId, approvedFields } = req.body ?? {};
  if (typeof applicationId !== 'string' || !Array.isArray(approvedFields) || approvedFields.length === 0) {
    res.status(400).json({
      error: pickMsg(
        {
          en: 'Application ID and at least one approved field are required.',
          hi: 'आवेदन आईडी और कम से कम एक स्वीकृत फ़ील्ड आवश्यक है।',
          mr: 'अर्ज आयडी आणि किमान एक मंजूर फील्ड आवश्यक आहे.',
        },
        reqLang,
      ),
    });
    return;
  }

  const appRow = db
    .prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?')
    .get(applicationId, req.user!.id) as Record<string, unknown> | undefined;
  if (!appRow) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.appNotFound, reqLang) });
    return;
  }

  const template = getTemplateSchema(String(appRow.template_id), Number(appRow.template_version));
  if (!template || !template.destinationPortal.supported) {
    res.status(400).json({
      error: pickMsg(
        {
          en: 'This service template does not have a supported destination test portal.',
          hi: 'इस सेवा टेम्पलेट के लिए कोई समर्थित गंतव्य टेस्ट पोर्टल उपलब्ध नहीं है।',
          mr: 'या सेवा टेम्पलेटसाठी समर्थित चाचणी पोर्टल उपलब्ध नाही.',
        },
        reqLang,
      ),
    });
    return;
  }

  const formData = JSON.parse(String(appRow.form_data_json || '{}')) as Record<string, unknown>;
  const issues = validateApplicationData(template, formData);
  if (issues.length > 0) {
    res.status(400).json({
      error: issues[0].message[reqLang] || pickMsg(SERVER_MESSAGES.appValidationFailed, reqLang),
      issues,
    });
    return;
  }

  const uploadedDocs = db
    .prepare('SELECT requirement_id FROM uploaded_documents WHERE application_id = ? AND user_id = ?')
    .all(applicationId, req.user!.id) as { requirement_id: string }[];
  const missingDocs = validateRequiredDocuments(
    template,
    formData,
    uploadedDocs.map((d) => ({ requirementId: d.requirement_id })),
  );
  if (missingDocs.length > 0) {
    res.status(400).json({ error: missingDocs[0].message[reqLang] || missingDocs[0].message.en, missingDocuments: missingDocs });
    return;
  }

  const allowedMappings = new Set(template.destinationPortal.fieldMappings.map((m) => m.sourceField));
  const cleanScope = approvedFields.filter((f): f is string => typeof f === 'string' && allowedMappings.has(f));
  if (cleanScope.length === 0) {
    res.status(400).json({ error: 'No mappable fields were approved for transfer.' });
    return;
  }

  const approvedPayload: Record<string, unknown> = {};
  for (const key of cleanScope) {
    if (formData[key] !== undefined) {
      approvedPayload[key] = formData[key];
    }
  }

  const rawCode = generateTransferCode();
  const codeHash = sha256Hex(rawCode);
  const transferId = `tr-${crypto.randomBytes(6).toString('hex')}`;
  const now = Date.now();
  const expiresAt = new Date(now + 10 * 60 * 1000).toISOString(); // 10 minutes TTL

  db.prepare(`
    INSERT INTO transfer_requests
    (id, code_hash, code_hint, user_id, application_id, destination_portal_id, approved_scope_json, approved_payload_json, status, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
  `).run(
    transferId,
    codeHash,
    `${rawCode.slice(0, 7)}-****`,
    req.user!.id,
    applicationId,
    template.destinationPortal.portalId,
    JSON.stringify(cleanScope),
    JSON.stringify(approvedPayload),
    expiresAt,
    new Date(now).toISOString(),
  );

  db.prepare(`UPDATE applications SET status = 'transfer_approved', updated_at = ? WHERE id = ? AND user_id = ?`).run(
    new Date(now).toISOString(),
    applicationId,
    req.user!.id,
  );

  logAuditEvent({
    userId: req.user!.id,
    actorRole: req.user!.role,
    eventType: 'TRANSFER_APPROVED',
    resourceType: 'transfer_request',
    resourceId: transferId,
    details: { destinationPortalId: template.destinationPortal.portalId, fieldCount: cleanScope.length },
  });

  res.status(201).json({
    transfer: {
      id: transferId,
      transferCode: rawCode, // Returned once upon approval
      destinationPortalId: template.destinationPortal.portalId,
      portalPath: template.destinationPortal.portalPath,
      approvedScope: cleanScope,
      expiresAt,
    },
  });
});

app.post('/api/transfers/:id/revoke', requireAuth, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const result = db
    .prepare(`UPDATE transfer_requests SET status = 'revoked' WHERE id = ? AND user_id = ? AND status = 'pending'`)
    .run(req.params.id, req.user!.id);

  if (result.changes === 0) {
    res.status(404).json({
      error: pickMsg(
        {
          en: 'Pending transfer request not found.',
          hi: 'लंबित ट्रांसफ़र अनुरोध नहीं मिला।',
          mr: 'प्रलंबित ट्रान्सफर विनंती सापडली नाही.',
        },
        reqLang,
      ),
    });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/transfers/redeem', rateLimit('transfer-redeem', 25, 10 * 60 * 1000), (req, res) => {
  const { transferCode, destinationPortalId } = req.body ?? {};
  if (typeof transferCode !== 'string' || typeof destinationPortalId !== 'string') {
    res.status(400).json({ error: 'Transfer code and destination portal identifier are required.' });
    return;
  }

  const normalizedCode = transferCode.trim().toUpperCase();
  const codeHash = sha256Hex(normalizedCode);

  const redeemTx = db.transaction(() => {
    const tr = db
      .prepare('SELECT * FROM transfer_requests WHERE code_hash = ?')
      .get(codeHash) as Record<string, unknown> | undefined;

    if (!tr) {
      return { status: 404, body: { error: 'Invalid transfer code. Verify the code generated in FormBandhu.' } };
    }
    if (tr.status === 'redeemed') {
      return { status: 409, body: { error: 'This single-use transfer code has already been redeemed.' } };
    }
    if (tr.status === 'revoked') {
      return { status: 410, body: { error: 'This transfer code was revoked by the applicant.' } };
    }
    if (tr.status === 'expired' || new Date(String(tr.expires_at)).getTime() <= Date.now()) {
      db.prepare(`UPDATE transfer_requests SET status = 'expired' WHERE id = ?`).run(tr.id);
      return { status: 410, body: { error: 'Transfer code expired (10-minute limit). Generate a fresh code in FormBandhu.' } };
    }
    if (String(tr.destination_portal_id) !== destinationPortalId.trim()) {
      return {
        status: 400,
        body: {
          error: `Wrong destination portal. This transfer is bound to "${tr.destination_portal_id}", not "${destinationPortalId}".`,
        },
      };
    }

    const now = new Date().toISOString();
    db.prepare(`UPDATE transfer_requests SET status = 'redeemed', redeemed_at = ? WHERE id = ?`).run(now, tr.id);
    db.prepare(`UPDATE applications SET status = 'populated_on_test_portal', updated_at = ? WHERE id = ?`).run(
      now,
      tr.application_id,
    );

    const adapter = db
      .prepare('SELECT field_mappings_json FROM portal_adapters WHERE id = ?')
      .get(tr.destination_portal_id) as { field_mappings_json: string } | undefined;

    const allMappings = adapter ? (JSON.parse(adapter.field_mappings_json) as { sourceField: string; targetSelector: string; targetLabel: string }[]) : [];
    const scopeSet = new Set(JSON.parse(String(tr.approved_scope_json || '[]')) as string[]);
    const scopedMappings = allMappings.filter((m) => scopeSet.has(m.sourceField));

    return {
      status: 200,
      body: {
        transferId: tr.id,
        destinationPortalId: tr.destination_portal_id,
        mappings: scopedMappings,
        payload: JSON.parse(String(tr.approved_payload_json || '{}')),
      },
    };
  });

  const outcome = redeemTx();
  if (outcome.status === 200) {
    logAuditEvent({
      eventType: 'TRANSFER_REDEEMED',
      resourceType: 'transfer_request',
      resourceId: outcome.body.transferId as string,
      details: { destinationPortalId },
    });
  }
  res.status(outcome.status).json(outcome.body);
});

// ==================== INDEPENDENT TEST PORTAL ROUTES ====================

app.post('/api/test-portal/submit', rateLimit('tp-submit', 20, 10 * 60 * 1000), (req, res) => {
  const { portalId, fields, verificationChallenge, verificationAnswer, manualDeclaration, transferId } = req.body ?? {};

  if (portalId !== 'test-scholarship-portal' && portalId !== 'test-admission-portal') {
    res.status(400).json({ error: 'Unknown demonstration portal identifier.' });
    return;
  }
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    res.status(400).json({ error: 'Submission fields are missing.' });
    return;
  }
  if (manualDeclaration !== true) {
    res.status(400).json({ error: 'Manual applicant declaration must be checked before submission.' });
    return;
  }

  // Verify simple deterministic simulated math/token challenge supplied by the portal UI
  if (
    !verificationChallenge ||
    typeof verificationChallenge.expected !== 'string' ||
    typeof verificationAnswer !== 'string' ||
    verificationChallenge.expected.trim() !== verificationAnswer.trim()
  ) {
    res.status(400).json({ error: 'Simulated verification code did not match. Please enter the displayed verification answer manually.' });
    return;
  }

  const portalValidationErr = validateTestPortalFields(portalId, fields as Record<string, unknown>, getRequestLang(req));
  if (portalValidationErr) {
    res.status(400).json({ error: portalValidationErr });
    return;
  }

  const recordId = `tpr-${crypto.randomBytes(6).toString('hex')}`;
  const referenceNumber = `DEMO-MH-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO test_portal_submissions
    (id, reference_number, transfer_id, portal_id, submitted_data_json, verification_method, status, submitted_at)
    VALUES (?, ?, ?, ?, ?, 'simulated_manual_verification', 'demo_submitted', ?)
  `).run(
    recordId,
    referenceNumber,
    typeof transferId === 'string' && transferId.trim() ? transferId.trim() : null,
    portalId,
    JSON.stringify(fields),
    now,
  );

  res.status(201).json({
    ok: true,
    recordId,
    referenceNumber,
    portalId,
    status: 'demo_submitted',
    submittedAt: now,
    notice: 'Stored in the separate Test Portal table. This is a controlled demonstration receipt, not an official government acknowledgement.',
  });
});

app.get('/api/test-portal/submissions/:ref', (req, res) => {
  const cleanRef = req.params.ref.trim().toUpperCase();
  const row = db
    .prepare(
      `SELECT id, reference_number, portal_id, submitted_data_json, verification_method, status, submitted_at
       FROM test_portal_submissions WHERE reference_number = ?`,
    )
    .get(cleanRef) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Demo reference number not found in Test Portal records.' });
    return;
  }

  const parsedData = JSON.parse(String(row.submitted_data_json || '{}')) as Record<string, unknown>;
  res.json({
    submission: {
      id: row.id,
      referenceNumber: row.reference_number,
      portalId: row.portal_id,
      applicantName: parsedData.fullName ?? 'Applicant',
      courseOrRoute: parsedData.courseName ?? parsedData.preferredBranch ?? 'N/A',
      verificationMethod: row.verification_method,
      status: row.status,
      submittedAt: row.submitted_at,
    },
  });
});

// ==================== PHYSICAL FORM ASSISTANT ROUTE ====================

app.post(
  '/api/physical-form/analyze',
  requireAuth,
  rateLimit('physical-form', 20, 10 * 60 * 1000),
  (req, res, next) => {
    const reqLang = getRequestLang(req);
    physicalFormUpload.single('formFile')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: pickMsg(SERVER_MESSAGES.fileExceeds15Mb, reqLang) });
        return;
      }
      next();
    });
  },
  async (req: AuthedRequest, res) => {
    const file = req.file;
    const lang = getRequestLang(req, req.user?.preferredLanguage || 'en');
    const manualText = typeof req.body?.manualText === 'string' ? req.body.manualText.trim() : '';
    const formName = typeof req.body?.formName === 'string' ? req.body.formName.trim().slice(0, 140) : '';

    if (!file && !manualText) {
      res.status(400).json({ error: pickMsg(SERVER_MESSAGES.physicalNeedInput, lang) });
      return;
    }
    if (manualText && hasDangerousScriptContent(manualText)) {
      res.status(400).json({ error: pickMsg(SERVER_MESSAGES.physicalUnsafeNotes, lang) });
      return;
    }

    let detectedMime: 'application/pdf' | 'image/jpeg' | 'image/png' | undefined;
    let extractedPdfText = '';
    if (file) {
      const fileCheck = await inspectUploadedFile({
        buffer: file.buffer,
        originalName: file.originalname,
        claimedMime: file.mimetype,
        allowedTypes: ['pdf', 'jpg', 'png'],
        maxSizeMb: 15,
        lang,
      });
      if (!fileCheck.ok || !fileCheck.mimeType) {
        res.status(400).json({ error: fileCheck.error || pickMsg(SERVER_MESSAGES.invalidUploadReq, lang) });
        return;
      }
      detectedMime = fileCheck.mimeType;
      extractedPdfText = fileCheck.extractedPdfText || '';
    }

    if (!getAiConfig()) {
      res.status(503).json({
        extractionAvailable: false,
        errorCode: 'unconfigured',
        error: getAiErrorLocalizedMessage('unconfigured', lang),
      });
      return;
    }

    try {
      const analysis = await analyzePhysicalFormWithAi({
        fileBuffer: file?.buffer,
        mimeType: detectedMime,
        fileName: file?.originalname,
        extractedPdfText,
        manualText,
        formName,
        language: lang,
      });

      logAuditEvent({
        userId: req.user!.id,
        actorRole: req.user!.role,
        eventType: 'PHYSICAL_FORM_ANALYZED',
        details: { language: lang, hadFile: Boolean(file), fieldCount: analysis.fields.length },
      });

      res.json({
        extractionAvailable: true,
        analysis,
        disclaimer: pickMsg(SERVER_MESSAGES.physicalDisclaimer, lang),
      });
    } catch (err) {
      if (err instanceof AiServiceError) {
        console.error('[physical-form] AI extraction error:', {
          code: err.code,
          httpStatus: err.httpStatus,
          ...(err.diagnostics || {}),
        });
        if (err.diagnostics?.retryAfterSec && err.diagnostics.retryAfterSec > 0) {
          res.setHeader('Retry-After', String(err.diagnostics.retryAfterSec));
        }
        res.status(err.httpStatus).json({
          extractionAvailable: false,
          errorCode: err.code,
          retryAfterSec: err.diagnostics?.retryAfterSec,
          error: getAiErrorLocalizedMessage(err.code, lang, err.diagnostics),
        });
        return;
      }
      console.error('[physical-form] Unexpected extraction failure');
      res.status(502).json({
        extractionAvailable: false,
        errorCode: 'upstream_error',
        error: getAiErrorLocalizedMessage('upstream_error', lang),
      });
    }
  },
);

// ==================== ADMIN & TEMPLATE MANAGEMENT ROUTES ====================

app.get('/api/admin/status', requireAuth, (req: AuthedRequest, res) => {
  const adminCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`).get() as { cnt: number };
  const hasEnvPasscode = Boolean(process.env.ADMIN_BOOTSTRAP_PASSCODE && process.env.ADMIN_BOOTSTRAP_PASSCODE.trim());
  const claimedHash = db.prepare(`SELECT value FROM app_settings WHERE key = 'admin_claim_passcode_hash'`).get();

  res.json({
    isAdmin: req.user!.role === 'admin',
    adminExists: adminCountRow.cnt > 0,
    hasEnvPasscode,
    claimInitialized: Boolean(claimedHash),
  });
});

app.post('/api/admin/claim', requireAuth, rateLimit('admin-claim', 10, 15 * 60 * 1000), (req: AuthedRequest, res) => {
  if (req.user!.isDemoAccount) {
    res.status(403).json({ error: 'The public demo applicant account cannot be elevated to administrator.' });
    return;
  }

  const { passcode } = req.body ?? {};
  if (typeof passcode !== 'string' || passcode.trim().length < 6) {
    res.status(400).json({ error: 'Passcode must be at least 6 characters.' });
    return;
  }

  const envPasscode = (process.env.ADMIN_BOOTSTRAP_PASSCODE || '').trim();
  const adminCountRow = db.prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'`).get() as { cnt: number };
  const claimRow = db.prepare(`SELECT value FROM app_settings WHERE key = 'admin_claim_passcode_hash'`).get() as
    | { value: string }
    | undefined;

  if (envPasscode) {
    if (passcode.trim() !== envPasscode) {
      res.status(403).json({ error: 'Invalid administrator bootstrap passcode.' });
      return;
    }
  } else if (adminCountRow.cnt === 0 && !claimRow) {
    // First-run atomic admin claim when no admin exists and no env passcode is set
    const hash = hashPassword(passcode.trim());
    db.prepare(`INSERT INTO app_settings (key, value, updated_at) VALUES ('admin_claim_passcode_hash', ?, ?)`).run(
      hash,
      new Date().toISOString(),
    );
  } else {
    res.status(403).json({
      error: 'Initial administrator has already been claimed. Set ADMIN_BOOTSTRAP_PASSCODE or ask an existing admin.',
    });
    return;
  }

  db.prepare(`UPDATE users SET role = 'admin', updated_at = ? WHERE id = ?`).run(
    new Date().toISOString(),
    req.user!.id,
  );
  logAuditEvent({ userId: req.user!.id, actorRole: 'admin', eventType: 'ADMIN_ROLE_CLAIMED' });

  res.json({ ok: true, user: getUserPayload(req.user!.id) });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const templates = db
    .prepare(
      `SELECT st.id, st.slug, st.category_id, st.active_version, st.status, st.updated_at,
              tv.official_source_name, tv.official_source_url, tv.academic_year, tv.last_verified_date, tv.schema_json
       FROM service_templates st
       JOIN template_versions tv ON tv.template_id = st.id AND tv.version = st.active_version
       ORDER BY st.created_at ASC`,
    )
    .all() as Record<string, unknown>[];

  const adapters = db.prepare('SELECT * FROM portal_adapters ORDER BY id ASC').all();
  const auditEvents = db.prepare('SELECT * FROM audit_events ORDER BY created_at DESC LIMIT 40').all();
  const counts = {
    users: (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c,
    applications: (db.prepare('SELECT COUNT(*) AS c FROM applications').get() as { c: number }).c,
    transfers: (db.prepare('SELECT COUNT(*) AS c FROM transfer_requests').get() as { c: number }).c,
    testPortalSubmissions: (db.prepare('SELECT COUNT(*) AS c FROM test_portal_submissions').get() as { c: number }).c,
  };

  res.json({
    counts,
    templates: templates.map((t) => ({
      id: t.id,
      slug: t.slug,
      categoryId: t.category_id,
      activeVersion: t.active_version,
      status: t.status,
      updatedAt: t.updated_at,
      officialSourceName: t.official_source_name,
      officialSourceUrl: t.official_source_url,
      academicYear: t.academic_year,
      lastVerifiedDate: t.last_verified_date,
      schema: JSON.parse(String(t.schema_json)),
    })),
    adapters,
    auditEvents,
  });
});

app.post('/api/admin/templates', requireAdmin, (req: AuthedRequest, res) => {
  const { schema } = req.body ?? {};
  if (!schema || typeof schema !== 'object' || typeof schema.id !== 'string' || !Array.isArray(schema.sections)) {
    res.status(400).json({ error: 'Valid service template schema JSON is required.' });
    return;
  }

  const cleanId = schema.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  if (!cleanId) {
    res.status(400).json({ error: 'Template ID must contain alphanumeric or hyphen characters.' });
    return;
  }

  const now = new Date().toISOString();
  const existing = db.prepare('SELECT active_version FROM service_templates WHERE id = ?').get(cleanId) as
    | { active_version: number }
    | undefined;

  const nextVersion = existing ? existing.active_version + 1 : 1;
  const fullSchema: ServiceTemplateSchema = {
    ...schema,
    id: cleanId,
    slug: cleanId,
    version: nextVersion,
  };

  if (existing) {
    db.prepare(`UPDATE service_templates SET active_version = ?, status = ?, updated_at = ? WHERE id = ?`).run(
      nextVersion,
      fullSchema.status || 'active',
      now,
      cleanId,
    );
  } else {
    db.prepare(`
      INSERT INTO service_templates (id, slug, category_id, active_version, status, created_at, updated_at)
      VALUES (?, ?, ?, 1, ?, ?, ?)
    `).run(cleanId, cleanId, fullSchema.categoryId || 'cat-scholarships', fullSchema.status || 'active', now, now);
  }

  db.prepare(`
    INSERT INTO template_versions
    (id, template_id, version, schema_json, official_source_name, official_source_url, academic_year, last_verified_date, created_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `${cleanId}-v${nextVersion}`,
    cleanId,
    nextVersion,
    JSON.stringify(fullSchema),
    fullSchema.officialSource?.portalName || 'Reference Portal',
    fullSchema.officialSource?.officialUrl || 'https://mahadbt.maharashtra.gov.in/',
    fullSchema.officialSource?.academicYear || '2026-27',
    fullSchema.officialSource?.lastVerifiedDate || now.slice(0, 10),
    now,
    req.user!.id,
  );

  if (fullSchema.destinationPortal?.supported) {
    db.prepare(`
      INSERT INTO portal_adapters (id, portal_name, portal_path, field_mappings_json, is_active, updated_at)
      VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(id) DO UPDATE SET
        portal_name = excluded.portal_name,
        portal_path = excluded.portal_path,
        field_mappings_json = excluded.field_mappings_json,
        updated_at = excluded.updated_at
    `).run(
      fullSchema.destinationPortal.portalId,
      fullSchema.destinationPortal.portalName.en,
      fullSchema.destinationPortal.portalPath,
      JSON.stringify(fullSchema.destinationPortal.fieldMappings),
      now,
    );
  }

  logAuditEvent({
    userId: req.user!.id,
    actorRole: 'admin',
    eventType: existing ? 'TEMPLATE_VERSION_PUBLISHED' : 'TEMPLATE_CREATED',
    resourceType: 'service_template',
    resourceId: cleanId,
    details: { version: nextVersion },
  });

  res.status(existing ? 200 : 201).json({ ok: true, templateId: cleanId, version: nextVersion });
});

app.patch('/api/admin/templates/:id/status', requireAdmin, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const { status } = req.body ?? {};
  if (status !== 'active' && status !== 'disabled' && status !== 'archived') {
    res.status(400).json({
      error: pickMsg(
        {
          en: 'Invalid status. Allowed: active, disabled, archived.',
          hi: 'अमान्य स्थिति। केवल active, disabled या archived अनुमत हैं।',
          mr: 'अयोग्य स्थिती. केवळ active, disabled किंवा archived परवानगी आहे.',
        },
        reqLang,
      ),
    });
    return;
  }
  const result = db
    .prepare('UPDATE service_templates SET status = ?, updated_at = ? WHERE id = ?')
    .run(status, new Date().toISOString(), req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: pickMsg(SERVER_MESSAGES.templateMissing, reqLang) });
    return;
  }
  logAuditEvent({
    userId: req.user!.id,
    actorRole: 'admin',
    eventType: 'TEMPLATE_STATUS_UPDATED',
    resourceType: 'service_template',
    resourceId: req.params.id,
    details: { status },
  });
  res.json({ ok: true });
});

app.delete('/api/admin/audit-events', requireAdmin, (_req: AuthedRequest, res) => {
  db.prepare('DELETE FROM audit_events').run();
  res.json({ ok: true });
});

app.delete('/api/admin/audit-events/:id', requireAdmin, (req: AuthedRequest, res) => {
  const reqLang = getRequestLang(req, req.user?.preferredLanguage || 'en');
  const result = db.prepare('DELETE FROM audit_events WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    res.status(404).json({
      error: pickMsg(
        {
          en: 'Activity event not found.',
          hi: 'गतिविधि रिकॉर्ड नहीं मिला।',
          mr: 'घडामोड नोंद सापडली नाही.',
        },
        reqLang,
      ),
    });
    return;
  }
  res.json({ ok: true });
});

// ==================== EXTENSION PACKAGE DOWNLOAD ====================

app.get('/api/extension/download', async (_req, res) => {
  try {
    const extDir = path.resolve(process.cwd(), 'chrome-extension');
    const zip = new JSZip();
    const files = ['manifest.json', 'popup.html', 'popup.js', 'content.js', 'icons/icon16.png', 'icons/icon48.png', 'icons/icon128.png'];
    for (const rel of files) {
      const fullPath = path.resolve(extDir, rel);
      if (fullPath.startsWith(extDir + path.sep) && fs.existsSync(fullPath)) {
        zip.file(rel, fs.readFileSync(fullPath));
      }
    }
    const buffer = await zip.generateAsync({ type: 'nodebuffer' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="formbandhu-chrome-extension.zip"');
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Could not package Chrome extension.' });
  }
});

// ==================== FRONTEND / VITE SERVING ====================

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('/test-portal', async (req, res) => {
      const htmlPath = path.resolve(process.cwd(), 'test-portal.html');
      const raw = fs.readFileSync(htmlPath, 'utf-8');
      const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
      res.status(200).setHeader('Content-Type', 'text/html').send(transformed);
    });

    app.get('/test-portal.html', async (req, res) => {
      const htmlPath = path.resolve(process.cwd(), 'test-portal.html');
      const raw = fs.readFileSync(htmlPath, 'utf-8');
      const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
      res.status(200).setHeader('Content-Type', 'text/html').send(transformed);
    });

    app.get('*', async (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      try {
        const htmlPath = path.resolve(process.cwd(), 'index.html');
        const raw = fs.readFileSync(htmlPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, raw);
        res.status(200).setHeader('Content-Type', 'text/html').send(transformed);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/test-portal', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'test-portal.html'));
    });
    app.get('/test-portal.html', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'test-portal.html'));
    });
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FormBandhu server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
