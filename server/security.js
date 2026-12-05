'use strict';

const crypto = require('crypto');

const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const DANGEROUS_HTML_PATTERN = /<\s*\/?\s*(script|iframe|object|embed|svg|link|meta|style)\b|javascript\s*:|on[a-z]+\s*=/i;
const CONTROL_CHARS_REGEX = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

function sanitizeText(value, maxLength = 500) {
  if (value === undefined || value === null) {
    return '';
  }
  const normalized = String(value).replace(CONTROL_CHARS_REGEX, '').trim();
  return normalized.slice(0, maxLength);
}

function containsDangerousMarkup(value) {
  if (typeof value !== 'string') {
    return false;
  }
  return DANGEROUS_HTML_PATTERN.test(value);
}

function hashSessionToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function verifyPassword(plainPassword, salt, expectedHashHex) {
  if (typeof plainPassword !== 'string' || !salt || !expectedHashHex) {
    return false;
  }
  const computed = crypto.scryptSync(plainPassword, salt, 64);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (computed.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(computed, expected);
}

function hashPassword(plainPassword, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return { salt, hash };
}

function createSession(db, userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();

  // Purge expired sessions opportunistically
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(new Date().toISOString());

  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)'
  ).run(tokenHash, userId, expiresAt);

  return { token: rawToken, expiresAt };
}

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (typeof authHeader !== 'string') {
    return null;
  }
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9._-]+)$/i);
  return match ? match[1] : null;
}

function resolveSessionUser(db, rawToken) {
  if (!rawToken) {
    return null;
  }
  const tokenHash = hashSessionToken(rawToken);
  const row = db
    .prepare(
      `SELECT s.token_hash, s.expires_at, u.id, u.username, u.full_name, u.email, u.role
       FROM sessions s
       JOIN staff_users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .get(tokenHash);

  if (!row) {
    return null;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    tokenHash: row.token_hash
  };
}

function securityHeadersMiddleware(_req, res, next) {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  next();
}

function requireAuth(db) {
  return (req, res, next) => {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        error: 'Unauthorized',
        code: 'AUTH_REQUIRED',
        message: 'Authentication required. Provide a valid Bearer session token.'
      });
    }

    const user = resolveSessionUser(db, token);
    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized',
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'Session token is invalid or has expired. Please sign in again.'
      });
    }

    req.user = user;
    return next();
  };
}

function requireStaff(db) {
  const authCheck = requireAuth(db);
  return (req, res, next) => {
    authCheck(req, res, () => {
      if (!req.user || req.user.role !== 'staff') {
        return res.status(403).json({
          error: 'Forbidden',
          code: 'STAFF_ROLE_REQUIRED',
          message: 'Access denied. Only authorized Lab Staff / Technicians (role = staff) may execute this action.'
        });
      }
      return next();
    });
  };
}

module.exports = {
  sanitizeText,
  containsDangerousMarkup,
  verifyPassword,
  hashPassword,
  createSession,
  hashSessionToken,
  extractBearerToken,
  resolveSessionUser,
  securityHeadersMiddleware,
  requireAuth,
  requireStaff
};
