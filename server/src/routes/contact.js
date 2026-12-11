import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { prisma } from '../db.js';
import { validate } from '../middleware/validate.js';
import { notifyAdmins } from '../utils/notify.js';

const r = Router();
r.use(rateLimit({ windowMs: 3600e3, limit: 5, message: { error: 'Too many messages. Please try later.' } }));
r.post('/', validate(z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().email().max(254), subject: z.string().trim().min(3).max(150), message: z.string().trim().min(10).max(3000) })), async (req, res) => {
  await prisma.contactMessage.create({ data: req.body });
  await notifyAdmins({ type: 'CONTACT', title: 'New contact message', message: `${req.body.name}: ${req.body.subject}`, link: '/admin/notifications' });
  res.status(201).json({ message: 'Thanks! We will get back to you soon.' });
});

// Public community stats for the landing page
r.get('/stats', async (_req, res) => {
  const [members, books, borrowed, donated, exchanges] = await Promise.all([
    prisma.user.count({ where: { role: 'USER' } }), prisma.book.count(), prisma.borrowTransaction.count(),
    prisma.donation.count({ where: { status: { in: ['APPROVED', 'RECEIVED'] } } }), prisma.exchangeRequest.count({ where: { status: 'COMPLETED' } }),
  ]);
  res.json({ members, books, borrowed, donated, exchanges });
});
export default r;
