import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { unauthorized, forbidden } from '../utils/errors.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function issueSession(res, user) {
  const csrf = crypto.randomBytes(24).toString('hex');
  // Role is deliberately NOT in the token; it is always re-read from the database.
  const token = jwt.sign({ sub: user.id, csrf }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.cookie('token', token, {
    httpOnly: true, secure: config.isProd || config.cookieSameSite === 'none',
    sameSite: config.cookieSameSite, domain: config.cookieDomain, maxAge: 7 * 86400000, path: '/',
  });
  return csrf;
}
export const clearSession = (res) => res.clearCookie('token', { httpOnly: true, sameSite: config.cookieSameSite, secure: config.isProd || config.cookieSameSite === 'none', domain: config.cookieDomain, path: '/' });

async function load(req) {
  const token = req.cookies?.token;
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, config.jwtSecret); } catch { return null; }
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.isActive) return null;
  req.user = user; req.csrf = payload.csrf;
  return user;
}

/** CSRF: state-changing requests must echo the per-session token (returned by /auth/me and login) in X-CSRF-Token. */
function checkCsrf(req) {
  if (SAFE.has(req.method)) return;
  const sent = req.get('x-csrf-token');
  if (!sent || !req.csrf || sent.length !== req.csrf.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(req.csrf))) {
    throw forbidden('Invalid CSRF token');
  }
}

export async function requireAuth(req, _res, next) {
  const user = await load(req);
  if (!user) throw unauthorized();
  checkCsrf(req);
  next();
}
export async function optionalAuth(req, _res, next) {
  await load(req);
  if (req.user) checkCsrf(req);
  next();
}
export async function requireAdmin(req, _res, next) {
  const user = await load(req);
  if (!user) throw unauthorized();
  if (user.role !== 'ADMIN') throw forbidden('Administrator access required');
  checkCsrf(req);
  next();
}
