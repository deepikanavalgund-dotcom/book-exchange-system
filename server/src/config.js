import 'dotenv/config';

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);
const isProd = process.env.NODE_ENV === 'production';

export const config = {
  isProd,
  port: Number(process.env.PORT || 4000),
  clientOrigins: list(process.env.CLIENT_URL || 'http://localhost:5173'),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieSameSite: process.env.COOKIE_SAMESITE || (isProd ? 'none' : 'lax'),
  cookieDomain: process.env.COOKIE_DOMAIN || undefined,
  requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION !== 'false',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  adminEmails: list(process.env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  smtp: {
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER, pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || 'Digital Public Library <no-reply@library.local>',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
};

if (!config.jwtSecret || config.jwtSecret.length < 32 || config.jwtSecret.startsWith('REPLACE_WITH')) {
  console.error('FATAL: set JWT_SECRET (>= 32 random chars) in server/.env');
  process.exit(1);
}
