import 'express-async-errors';
import express from 'express';
import http from 'http';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config.js';
import { prisma } from './db.js';
import { initSocket } from './socket.js';
import { startJobs } from './jobs.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { UPLOAD_DIR } from './utils/upload.js';
import auth from './routes/auth.js';
import users from './routes/users.js';
import books from './routes/books.js';
import wishlist from './routes/wishlist.js';
import borrow from './routes/borrow.js';
import donations from './routes/donations.js';
import exchange from './routes/exchange.js';
import ebooks from './routes/ebooks.js';
import study from './routes/study.js';
import dashboard from './routes/dashboard.js';
import notifications from './routes/notifications.js';
import contact from './routes/contact.js';
import admin from './routes/admin.js';

const app = express();
app.set('trust proxy', 1); // Render/Railway sit behind a proxy: needed for correct client IPs (rate limiting) and secure cookies
app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (origin, cb) => (!origin || config.clientOrigins.includes(origin) ? cb(null, true) : cb(new Error('Not allowed by CORS'))),
  credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests, slow down.' } }));
// Uploaded images (local-dev fallback when Cloudinary isn't configured). Only the images folder is public; e-books are served via the authenticated API.
app.use('/uploads/images', express.static(path.join(UPLOAD_DIR, 'images'), { maxAge: '7d', setHeaders: (res) => res.set('X-Content-Type-Options', 'nosniff') }));

app.get('/health', async (_req, res) => { await prisma.$queryRaw`SELECT 1`; res.json({ ok: true }); });
app.use('/api/auth', auth);
app.use('/api/users', users);
app.use('/api/books', books);
app.use('/api/wishlist', wishlist);
app.use('/api/borrow', borrow);
app.use('/api/donations', donations);
app.use('/api/exchange', exchange);
app.use('/api/ebooks', ebooks);
app.use('/api/study', study);
app.use('/api/dashboard', dashboard);
app.use('/api/notifications', notifications);
app.use('/api/contact', contact);
app.use('/api/admin', admin);
app.use(notFoundHandler);
app.use(errorHandler);

const server = http.createServer(app);
initSocket(server);
server.listen(config.port, () => { console.log(`API listening on :${config.port}`); startJobs(); });
