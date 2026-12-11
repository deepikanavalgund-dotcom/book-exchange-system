import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { config } from '../config.js';
import { validate } from '../middleware/validate.js';
import { issueSession, clearSession, requireAuth } from '../middleware/auth.js';
import { badRequest, unauthorized, forbidden } from '../utils/errors.js';
import { publicUser, sha256, randomToken } from '../utils/helpers.js';
import { sendMail } from '../utils/mail.js';
import { notifyAdmins } from '../utils/notify.js';

const r = Router();
const google = new OAuth2Client(config.googleClientId);
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } });
// strict limiter on credential endpoints only (the SPA calls /me on every load)
r.use(['/login', '/register', '/admin', '/google', '/forgot-password', '/reset-password', '/resend-verification', '/verify-email', '/change-password'], authLimiter);

const password = z.string().min(8, 'Password must be at least 8 characters').max(72)
  .regex(/[a-z]/, 'Password needs a lowercase letter').regex(/[A-Z]/, 'Password needs an uppercase letter').regex(/[0-9]/, 'Password needs a number');
const email = z.string().trim().toLowerCase().email().max(254);
// NOTE: schemas have no "role" key, and validate() strips unknown keys, so a client can never self-assign ADMIN.
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email, password });
const loginSchema = z.object({ email, password: z.string().min(1).max(72) });
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

function session(res, user) {
  const csrfToken = issueSession(res, user);
  return { user: publicUser(user), csrfToken };
}

async function sendVerification(user) {
  const token = randomToken();
  await prisma.user.update({ where: { id: user.id }, data: { verifyTokenHash: sha256(token), verifyExpires: new Date(Date.now() + 24 * 3600e3) } });
  const link = `${config.clientOrigins[0]}/verify-email?token=${token}`;
  await sendMail({ to: user.email, subject: 'Verify your email – Digital Public Library', text: `Welcome ${user.name}! Verify your email: ${link}\n(link valid for 24 hours)`, html: `<p>Welcome ${user.name.replace(/[<>&]/g, '')}!</p><p><a href="${link}">Verify your email</a> (valid for 24 hours)</p>` });
}

r.post('/register', validate(registerSchema), async (req, res) => {
  const { name, email, password } = req.body;
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw badRequest('Unable to register with these details'); // avoid account enumeration detail
  const user = await prisma.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12), emailVerified: !config.requireEmailVerification },
  });
  await notifyAdmins({ type: 'NEW_USER', title: 'New member', message: `${name} joined the library.`, link: '/admin/users' });
  if (config.requireEmailVerification) {
    await sendVerification(user);
    return res.status(201).json({ message: 'Account created. Check your email to verify your address before signing in.', needsVerification: true });
  }
  res.status(201).json(session(res, user));
});

async function passwordLogin(req, res, { adminOnly }) {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH); // constant-ish time
  if (!user || !user.passwordHash || !ok) throw unauthorized('Invalid email or password');
  if (!user.isActive) throw forbidden('This account has been deactivated');
  if (adminOnly && user.role !== 'ADMIN') throw forbidden('This portal is for approved administrators only');
  if (!user.emailVerified && config.requireEmailVerification) throw forbidden('Please verify your email first');
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  res.json(session(res, user));
}
r.post('/login', validate(loginSchema), (req, res) => passwordLogin(req, res, { adminOnly: false }));
r.post('/admin/login', validate(loginSchema), (req, res) => passwordLogin(req, res, { adminOnly: true }));

async function verifyGoogle(credential) {
  if (!config.googleClientId) throw badRequest('Google sign-in is not configured on this server (GOOGLE_CLIENT_ID missing)');
  let payload;
  try { payload = (await google.verifyIdToken({ idToken: credential, audience: config.googleClientId })).getPayload(); }
  catch { throw unauthorized('Google token could not be verified'); }
  if (!payload?.email || !payload.email_verified) throw unauthorized('Google account email is not verified');
  return payload;
}
const googleSchema = z.object({ credential: z.string().min(20).max(4096) });

r.post('/google', validate(googleSchema), async (req, res) => {
  const p = await verifyGoogle(req.body.credential);
  const emailAddr = p.email.toLowerCase();
  let user = await prisma.user.findFirst({ where: { OR: [{ googleId: p.sub }, { email: emailAddr }] } });
  if (user) {
    if (!user.isActive) throw forbidden('This account has been deactivated');
    user = await prisma.user.update({ where: { id: user.id }, data: { googleId: user.googleId || p.sub, emailVerified: true, avatarUrl: user.avatarUrl || p.picture, lastLoginAt: new Date() } });
  } else {
    user = await prisma.user.create({ data: { name: p.name || emailAddr.split('@')[0], email: emailAddr, googleId: p.sub, avatarUrl: p.picture, emailVerified: true, lastLoginAt: new Date() } });
    await notifyAdmins({ type: 'NEW_USER', title: 'New member', message: `${user.name} joined the library.`, link: '/admin/users' });
  }
  res.json(session(res, user));
});

// Admin Google sign-in: only accounts already ADMIN in the DB, or listed in ADMIN_EMAILS, may enter.
r.post('/admin/google', validate(googleSchema), async (req, res) => {
  const p = await verifyGoogle(req.body.credential);
  const emailAddr = p.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email: emailAddr } });
  const approved = user?.role === 'ADMIN' || config.adminEmails.includes(emailAddr);
  if (!approved) throw forbidden('This Google account is not an approved administrator');
  if (user && !user.isActive) throw forbidden('This account has been deactivated');
  const data = { role: 'ADMIN', googleId: user?.googleId || p.sub, emailVerified: true, lastLoginAt: new Date() };
  user = user
    ? await prisma.user.update({ where: { id: user.id }, data })
    : await prisma.user.create({ data: { ...data, name: p.name || emailAddr, email: emailAddr, avatarUrl: p.picture } });
  res.json(session(res, user));
});

r.post('/logout', (_req, res) => { clearSession(res); res.json({ ok: true }); });

r.get('/me', async (req, res, next) => {
  // Soft endpoint: returns { user: null } when logged out so the SPA can bootstrap without a 401 flood.
  const jwt = (await import('jsonwebtoken')).default;
  try {
    const p = jwt.verify(req.cookies?.token || '', config.jwtSecret);
    const user = await prisma.user.findUnique({ where: { id: p.sub } });
    if (!user || !user.isActive) return res.json({ user: null });
    res.json({ user: publicUser(user), csrfToken: p.csrf });
  } catch { res.json({ user: null }); }
});

r.post('/verify-email', validate(z.object({ token: z.string().length(64) })), async (req, res) => {
  const user = await prisma.user.findFirst({ where: { verifyTokenHash: sha256(req.body.token), verifyExpires: { gt: new Date() } } });
  if (!user) throw badRequest('Verification link is invalid or expired');
  const updated = await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true, verifyTokenHash: null, verifyExpires: null } });
  res.json(session(res, updated));
});

r.post('/resend-verification', validate(z.object({ email })), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user && !user.emailVerified) await sendVerification(user);
  res.json({ message: 'If that account needs verification, a new email has been sent.' });
});

r.post('/forgot-password', validate(z.object({ email })), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } });
  if (user && user.isActive) {
    const token = randomToken();
    await prisma.user.update({ where: { id: user.id }, data: { resetTokenHash: sha256(token), resetExpires: new Date(Date.now() + 3600e3) } });
    const link = `${config.clientOrigins[0]}/reset-password?token=${token}`;
    await sendMail({ to: user.email, subject: 'Reset your password – Digital Public Library', text: `Reset your password (valid 1 hour): ${link}`, html: `<p><a href="${link}">Reset your password</a> (valid for 1 hour)</p>` });
  }
  res.json({ message: 'If an account exists for that email, a reset link has been sent.' });
});

r.post('/reset-password', validate(z.object({ token: z.string().length(64), password })), async (req, res) => {
  const user = await prisma.user.findFirst({ where: { resetTokenHash: sha256(req.body.token), resetExpires: { gt: new Date() } } });
  if (!user) throw badRequest('Reset link is invalid or expired');
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(req.body.password, 12), resetTokenHash: null, resetExpires: null, emailVerified: true } });
  res.json({ message: 'Password updated. You can now sign in.' });
});

r.post('/change-password', requireAuth, validate(z.object({ currentPassword: z.string().max(72).optional(), newPassword: password })), async (req, res) => {
  const u = req.user;
  if (u.passwordHash && !(await bcrypt.compare(req.body.currentPassword || '', u.passwordHash))) throw unauthorized('Current password is incorrect');
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(req.body.newPassword, 12) } });
  res.json({ message: 'Password updated' });
});

export default r;
