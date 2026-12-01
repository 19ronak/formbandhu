import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SEED_CATEGORIES, SEED_TEMPLATES } from '../src/data/seedTemplates.ts';

const DATA_DIR = process.env.FORMBANDHU_DATA_DIR
  ? path.resolve(process.env.FORMBANDHU_DATA_DIR)
  : path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'private_uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const DB_PATH = path.resolve(DATA_DIR, 'formbandhu.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'applicant' CHECK (role IN ('applicant', 'admin')),
      email_verified INTEGER NOT NULL DEFAULT 0,
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'mr')),
      is_demo_account INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      dob TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      district TEXT DEFAULT '',
      taluka TEXT DEFAULT '',
      address_line TEXT DEFAULT '',
      education_level TEXT DEFAULT '',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      name_mr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      description_hi TEXT NOT NULL,
      description_mr TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS service_templates (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      category_id TEXT NOT NULL REFERENCES service_categories(id),
      active_version INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS template_versions (
      id TEXT PRIMARY KEY,
      template_id TEXT NOT NULL REFERENCES service_templates(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      schema_json TEXT NOT NULL,
      official_source_name TEXT NOT NULL,
      official_source_url TEXT NOT NULL,
      academic_year TEXT NOT NULL,
      last_verified_date TEXT NOT NULL,
      created_at TEXT NOT NULL,
      created_by TEXT,
      UNIQUE(template_id, version)
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      template_id TEXT NOT NULL REFERENCES service_templates(id),
      template_version INTEGER NOT NULL,
      application_type TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      form_data_json TEXT NOT NULL DEFAULT '{}',
      submission_reference TEXT,
      portal_record_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      requirement_id TEXT NOT NULL,
      original_name TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      sha256 TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'manual_review_needed',
      verification_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS portal_adapters (
      id TEXT PRIMARY KEY,
      portal_name TEXT NOT NULL,
      portal_path TEXT NOT NULL,
      field_mappings_json TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transfer_requests (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      code_hint TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      destination_portal_id TEXT NOT NULL,
      approved_scope_json TEXT NOT NULL,
      approved_payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'redeemed', 'expired', 'revoked')),
      expires_at TEXT NOT NULL,
      redeemed_at TEXT,
      created_at TEXT NOT NULL
    );

    -- Separate storage table exclusively for the independent Test Portal
    CREATE TABLE IF NOT EXISTS test_portal_submissions (
      id TEXT PRIMARY KEY,
      reference_number TEXT NOT NULL UNIQUE,
      transfer_id TEXT,
      portal_id TEXT NOT NULL,
      submitted_data_json TEXT NOT NULL,
      verification_method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'demo_submitted',
      submitted_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      actor_role TEXT,
      event_type TEXT NOT NULL,
      resource_type TEXT,
      resource_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_applications_user ON applications(user_id, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_docs_app ON uploaded_documents(application_id, user_id);
    CREATE INDEX IF NOT EXISTS idx_transfers_user ON transfer_requests(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at DESC);
  `);

  try {
    db.exec(`ALTER TABLE uploaded_documents ADD COLUMN verification_note TEXT NOT NULL DEFAULT ''`);
  } catch {
    // Column already exists on fresh or migrated DBs
  }

  seedInitialData();
}

function seedInitialData(): void {
  const now = new Date().toISOString();

  const insertCat = db.prepare(`
    INSERT OR IGNORE INTO service_categories
    (id, slug, name_en, name_hi, name_mr, description_en, description_hi, description_mr, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const cat of SEED_CATEGORIES) {
    insertCat.run(
      cat.id,
      cat.slug,
      cat.name.en,
      cat.name.hi,
      cat.name.mr,
      cat.description.en,
      cat.description.hi,
      cat.description.mr,
      cat.sortOrder,
    );
  }

  const existingTemplate = db.prepare('SELECT id FROM service_templates WHERE id = ?');
  const insertTemplate = db.prepare(`
    INSERT INTO service_templates (id, slug, category_id, active_version, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertVersion = db.prepare(`
    INSERT INTO template_versions
    (id, template_id, version, schema_json, official_source_name, official_source_url, academic_year, last_verified_date, created_at, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const upsertAdapter = db.prepare(`
    INSERT OR IGNORE INTO portal_adapters (id, portal_name, portal_path, field_mappings_json, is_active, updated_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `);

  const updateSeedVersion = db.prepare(`
    UPDATE template_versions
    SET schema_json = ?, official_source_name = ?, official_source_url = ?, academic_year = ?, last_verified_date = ?
    WHERE id = ? AND created_by = 'system-seed'
  `);

  for (const tpl of SEED_TEMPLATES) {
    const found = existingTemplate.get(tpl.id);
    if (!found) {
      insertTemplate.run(tpl.id, tpl.slug, tpl.categoryId, tpl.version, tpl.status, now, now);
      insertVersion.run(
        `${tpl.id}-v${tpl.version}`,
        tpl.id,
        tpl.version,
        JSON.stringify(tpl),
        tpl.officialSource.portalName,
        tpl.officialSource.officialUrl,
        tpl.officialSource.academicYear,
        tpl.officialSource.lastVerifiedDate,
        now,
        'system-seed',
      );
    } else {
      updateSeedVersion.run(
        JSON.stringify(tpl),
        tpl.officialSource.portalName,
        tpl.officialSource.officialUrl,
        tpl.officialSource.academicYear,
        tpl.officialSource.lastVerifiedDate,
        `${tpl.id}-v${tpl.version}`,
      );
    }
    if (tpl.destinationPortal.supported) {
      upsertAdapter.run(
        tpl.destinationPortal.portalId,
        tpl.destinationPortal.portalName.en,
        tpl.destinationPortal.portalPath,
        JSON.stringify(tpl.destinationPortal.fieldMappings),
        now,
      );
    }
  }

  // Seed one synthetic public demo applicant account (strictly non-admin, synthetic data only)
  const demoEmail = 'demo.applicant@example.test';
  const existingDemo = db.prepare('SELECT id FROM users WHERE email = ?').get(demoEmail);
  if (!existingDemo) {
    const demoUserId = 'demo-applicant-001';
    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, role, email_verified, preferred_language, is_demo_account, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'applicant', 1, 'en', 1, ?, ?)
    `).run(demoUserId, demoEmail, hashPassword('FormBandhuDemo#2026'), 'Aarav Deshmukh (Demo)', now, now);

    db.prepare(`
      INSERT INTO user_profiles (user_id, dob, phone, district, taluka, address_line, education_level, updated_at)
      VALUES (?, '2005-06-15', '9800000001', 'Pune', 'Haveli', 'Flat 12, Demo Residency, Shivajinagar, Pune 411005', 'undergraduate', ?)
    `).run(demoUserId, now);

    seedDemoApplicationForUser(demoUserId);
  }

  // Seed or sync protected admin account strictly from server-side environment variables
  const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envAdminPassword = process.env.ADMIN_PASSWORD || '';
  if (envAdminEmail && envAdminPassword) {
    const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get(envAdminEmail) as
      | { id: string }
      | undefined;
    if (existingAdmin) {
      db.prepare(`UPDATE users SET role = 'admin', password_hash = ?, updated_at = ? WHERE id = ?`).run(
        hashPassword(envAdminPassword),
        now,
        existingAdmin.id,
      );
    } else {
      const adminId = `admin-${crypto.randomBytes(6).toString('hex')}`;
      db.prepare(`
        INSERT INTO users (id, email, password_hash, full_name, role, email_verified, preferred_language, is_demo_account, created_at, updated_at)
        VALUES (?, ?, ?, 'Administrator', 'admin', 1, 'en', 0, ?, ?)
      `).run(adminId, envAdminEmail, hashPassword(envAdminPassword), now, now);
      db.prepare(`INSERT OR IGNORE INTO user_profiles (user_id, updated_at) VALUES (?, ?)`).run(adminId, now);
    }
  }
}

export function seedDemoApplicationForUser(userId: string): void {
  const now = new Date().toISOString();
  const appId = `app-demo-${crypto.randomBytes(4).toString('hex')}`;
  const sampleData = {
    schemeName: 'goi_post_matric',
    applicationType: 'fresh',
    fullName: 'Aarav Sunil Deshmukh',
    dob: '2005-06-15',
    gender: 'male',
    email: 'demo.applicant@example.test',
    phone: '9800000001',
    district: 'Pune',
    pinCode: '411005',
    domicileMaharashtra: true,
    address: 'Flat 12, Demo Residency, Shivajinagar, Pune 411005',
    courseLevel: 'undergraduate',
    academicYear: 'Year 2',
    institutionName: 'Demo Institute of Engineering, Pune',
    courseName: 'B.E. Computer Engineering',
    previousMarksPercent: 82.4,
    annualFamilyIncome: 180000,
    hostelStatus: 'Day Scholar',
  };
  db.prepare(`
    INSERT INTO applications
    (id, user_id, template_id, template_version, application_type, title, status, form_data_json, created_at, updated_at)
    VALUES (?, ?, 'maharashtra-scholarship', 1, 'scholarship', ?, 'ready_for_review', ?, ?, ?)
  `).run(appId, userId, 'Sample Scholarship Draft (Synthetic)', JSON.stringify(sampleData), now, now);
}

export function logAuditEvent(params: {
  userId?: string | null;
  actorRole?: string | null;
  eventType: string;
  resourceType?: string;
  resourceId?: string;
  details?: Record<string, unknown>;
}): void {
  try {
    db.prepare(`
      INSERT INTO audit_events (id, user_id, actor_role, event_type, resource_type, resource_id, details_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      params.userId ?? null,
      params.actorRole ?? null,
      params.eventType,
      params.resourceType ?? null,
      params.resourceId ?? null,
      JSON.stringify(params.details ?? {}),
      new Date().toISOString(),
    );
  } catch {
    // Non-blocking audit logging; avoid leaking internals
  }
}
