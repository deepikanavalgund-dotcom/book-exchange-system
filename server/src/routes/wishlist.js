import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { notFound } from '../utils/errors.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const rows = await prisma.wishlist.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, include: { book: { include: { category: true } } } });
  res.json(rows.map((w) => w.book));
});
r.post('/:bookId', async (req, res) => {
  const book = await prisma.book.findUnique({ where: { id: req.params.bookId }, select: { id: true } });
  if (!book) throw notFound('Book not found');
  await prisma.wishlist.upsert({ where: { userId_bookId: { userId: req.user.id, bookId: book.id } }, create: { userId: req.user.id, bookId: book.id }, update: {} });
  res.status(201).json({ wishlisted: true });
});
r.delete('/:bookId', async (req, res) => {
  await prisma.wishlist.deleteMany({ where: { userId: req.user.id, bookId: req.params.bookId } });
  res.json({ wishlisted: false });
});
export default r;
