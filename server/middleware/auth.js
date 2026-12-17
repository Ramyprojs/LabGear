import crypto from 'node:crypto';
import { AppError } from '../utils/errors.js';

export const SESSION_COOKIE_NAME = 'labgear_sid';

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of String(cookieHeader).split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function attachSession(service) {
  return (req, _res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    const authHeader = req.get('authorization') || '';
    const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader);
    const bearerToken = bearerMatch ? bearerMatch[1].trim() : '';

    const token = cookieToken || bearerToken;
    const source = cookieToken ? 'cookie' : bearerToken ? 'bearer' : null;

    if (token) {
      const session = service.getSession(token);
      if (session) {
        req.authSession = session;
        req.authUser = session.user;
        req.authSource = source;
      }
    }
    next();
  };
}

export function verifyCsrfIfCookie(req, _res, next) {
  if (req.authSession && req.authSource === 'cookie') {
    const headerToken = req.get('x-csrf-token');
    if (!constantTimeEquals(headerToken, req.authSession.csrfToken)) {
      return next(new AppError(403, 'CSRF_INVALID', 'Missing or invalid X-CSRF-Token header.'));
    }
  }
  return next();
}

export function requireStaff(req, _res, next) {
  if (!req.authUser) {
    return next(
      new AppError(401, 'UNAUTHORIZED', 'Authentication is required for staff operations.')
    );
  }
  if (req.authUser.role !== 'staff') {
    return next(
      new AppError(403, 'FORBIDDEN', 'Only authorized Lab Staff may perform this operation.')
    );
  }
  return verifyCsrfIfCookie(req, _res, next);
}
