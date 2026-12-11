import crypto from 'crypto';
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);
export const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const clientIp = (req) => req.ip;

export function publicUser(u) {
  if (!u) return null;
  const { passwordHash, verifyTokenHash, verifyExpires, resetTokenHash, resetExpires, googleId, ...rest } = u;
  return { ...rest, hasPassword: !!passwordHash };
}

export function pageParams(q) {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(q.limit) || 20));
  return { page, limit, skip: (page - 1) * limit, take: limit };
}
