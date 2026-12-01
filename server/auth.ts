import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import { getRequestLang, pickMsg, SERVER_MESSAGES } from './i18n.ts';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: 'applicant' | 'admin';
  emailVerified: boolean;
  preferredLanguage: 'en' | 'hi' | 'mr';
  isDemoAccount: boolean;
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
  sessionTokenHash?: string;
}

export const SESSION_COOKIE_NAME = 'fb_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function createSession(userId: string): { token: string; expiresAt: string } {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(token);
  const now = Date.now();
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();

  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
    VALUES (?, ?, ?, ?)
  `).run(tokenHash, userId, expiresAt, new Date(now).toISOString());

  return { token, expiresAt };
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  if (isHttps) {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  } else {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    process.env.NODE_ENV === 'production';

  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    partitioned: isHttps,
    path: '/',
  });
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k) result[k] = decodeURIComponent(v);
    }
  }
  return result;
}

export function extractTokenFromRequest(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) return { token: cookieToken, viaCookie: true };
  return { token: null, viaCookie: false };
}

function isSameOriginMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'FormBandhu' || xrw === 'XMLHttpRequest') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const lang = getRequestLang(req);
  const { token, viaCookie } = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: pickMsg(SERVER_MESSAGES.unauthRequired, lang) });
    return;
  }
  if (viaCookie && !isSameOriginMutation(req)) {
    res.status(403).json({
      error: pickMsg(
        {
          en: 'Cross-origin request rejected.',
          hi: 'क्रॉस-ओरिजिन अनुरोध अस्वीकृत किया गया।',
          mr: 'क्रॉस-ओरिजिन विनंती नाकारली आहे.',
        },
        lang,
      ),
    });
    return;
  }

  const tokenHash = sha256Hex(token);
  const row = db
    .prepare(
      `
      SELECT s.token_hash, s.expires_at,
             u.id, u.email, u.full_name, u.role, u.email_verified, u.preferred_language, u.is_demo_account
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `,
    )
    .get(tokenHash) as
    | {
        token_hash: string;
        expires_at: string;
        id: string;
        email: string;
        full_name: string;
        role: 'applicant' | 'admin';
        email_verified: number;
        preferred_language: 'en' | 'hi' | 'mr';
        is_demo_account: number;
      }
    | undefined;

  if (!row) {
    res.status(401).json({
      error: pickMsg(
        {
          en: 'Session is invalid or signed out.',
          hi: 'सत्र अमान्य है या साइन आउट हो चुका है।',
          mr: 'सत्र अयोग्य आहे किंवा साइन आउट झाले आहे.',
        },
        lang,
      ),
    });
    return;
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    res.status(401).json({
      error: pickMsg(
        {
          en: 'Session expired. Please sign in again.',
          hi: 'सत्र समाप्त हो गया है। कृपया पुनः साइन इन करें।',
          mr: 'सत्राची मुदत संपली आहे. कृपया पुन्हा साइन इन करा.',
        },
        lang,
      ),
    });
    return;
  }

  req.sessionTokenHash = tokenHash;
  req.user = {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    preferredLanguage: row.preferred_language,
    isDemoAccount: Boolean(row.is_demo_account),
  };
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    const lang = getRequestLang(req);
    if (!req.user || req.user.role !== 'admin') {
      res.status(403).json({
        error: pickMsg(
          {
            en: 'Administrator privileges required.',
            hi: 'प्रशासक (Admin) अधिकार आवश्यक हैं।',
            mr: 'प्रशासक (Admin) अधिकार आवश्यक आहेत.',
          },
          lang,
        ),
      });
      return;
    }
    next();
  });
}

// Simple sliding-window rate limiter per IP + bucket
const rateBuckets = new Map<string, number[]>();

export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authedUserId = (req as AuthedRequest).user?.id;
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
      .toString()
      .split(',')[0]
      .trim();
    const key = `${bucket}:${authedUserId || ip}`;
    const now = Date.now();
    const timestamps = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxRequests) {
      res.status(429).json({ error: pickMsg(SERVER_MESSAGES.rateLimitExceeded, getRequestLang(req)) });
      return;
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}
