import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { notifyAdmins } from '../utils/notify.js';

const r = Router();
r.use(requireAuth);
const MAX_ACTIVE = 5;

r.post('/request', validate(z.object({ bookId: z.string().min(1), days: z.number().int().min(7).max(28).default(14) })), async (req, res) => {
  const { bookId, days } = req.body;
  const uid = req.user.id;
  const book = await prisma.book.findUnique({ where: { id: bookId } });
  if (!book) throw notFound('Book not found');
  if (book.availableCopies < 1) throw conflict('This book is currently unavailable. Add it to your wishlist to be notified when it returns.');
  const dup = await prisma.borrowRequest.findFirst({ where: { userId: uid, bookId, status: 'PENDING' } });
  if (dup) throw conflict('You already have a pending request for this book');
  const holding = await prisma.borrowTransaction.findFirst({ where: { userId: uid, bookId, status: { in: ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'] } } });
  if (holding) throw conflict('You already have this book');
  const active = await prisma.borrowTransaction.count({ where: { userId: uid, status: { in: ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'] } } });
  const pending = await prisma.borrowRequest.count({ where: { userId: uid, status: 'PENDING' } });
  if (active + pending >= MAX_ACTIVE) throw badRequest(`You can have at most ${MAX_ACTIVE} borrowed/requested books at a time`);
  const request = await prisma.borrowRequest.create({ data: { userId: uid, bookId, days } });
  await notifyAdmins({ type: 'BORROW_REQUEST', title: 'New borrow request', message: `${req.user.name} requested "${book.title}".`, link: '/admin/requests' });
  res.status(201).json(request);
});

r.get('/mine', async (req, res) => {
  const uid = req.user.id;
  const [requests, loans] = await Promise.all([
    prisma.borrowRequest.findMany({ where: { userId: uid }, orderBy: { createdAt: 'desc' }, include: { book: { include: { category: true } } } }),
    prisma.borrowTransaction.findMany({ where: { userId: uid }, orderBy: { borrowedAt: 'desc' }, include: { book: { include: { category: true } }, returnRecord: true } }),
  ]);
  res.json({ requests, loans });
});

r.delete('/request/:id', async (req, res) => {
  const r1 = await prisma.borrowRequest.updateMany({ where: { id: req.params.id, userId: req.user.id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
  if (!r1.count) throw notFound('Pending request not found');
  res.json({ ok: true });
});

r.post('/:id/return-request', async (req, res) => {
  const loan = await prisma.borrowTransaction.findFirst({ where: { id: req.params.id, userId: req.user.id }, include: { book: true } });
  if (!loan) throw notFound('Loan not found');
  if (!['ACTIVE', 'OVERDUE'].includes(loan.status)) throw conflict('A return cannot be requested for this loan');
  const upd = await prisma.borrowTransaction.update({ where: { id: loan.id }, data: { status: 'RETURN_REQUESTED' } });
  await notifyAdmins({ type: 'RETURN_REQUEST', title: 'Return requested', message: `${req.user.name} wants to return "${loan.book.title}".`, link: '/admin/requests' });
  res.json(upd);
});

export default r;
