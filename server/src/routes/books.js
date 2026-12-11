import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { notFound } from '../utils/errors.js';
import { pageParams } from '../utils/helpers.js';

const r = Router();
const bookInclude = { category: true, ebook: { select: { id: true, rightsConfirmed: true } } };
const shape = (b) => { const { ebook, ...rest } = b; return { ...rest, hasEbook: !!ebook?.rightsConfirmed, ebookId: ebook?.rightsConfirmed ? ebook.id : null }; };

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().max(60).optional(),
  availability: z.enum(['available', 'unavailable', 'ebook']).optional(),
  sort: z.enum(['popular', 'recent', 'title']).default('popular'),
  page: z.string().optional(), limit: z.string().optional(),
}).passthrough();

r.get('/categories', async (_req, res) => {
  const cats = await prisma.category.findMany({ orderBy: { name: 'asc' }, include: { _count: { select: { books: true } } } });
  res.json(cats);
});

r.get('/', validate(listQuery, 'query'), async (req, res) => {
  const { q, category, availability, sort } = req.query;
  const { page, limit, skip, take } = pageParams(req.query);
  const where = { AND: [] };
  if (q) where.AND.push({ OR: [
    { title: { contains: q, mode: 'insensitive' } }, { author: { contains: q, mode: 'insensitive' } },
    { isbn: { contains: q.replace(/-/g, '') } }, { isbn: { contains: q } },
    { category: { name: { contains: q, mode: 'insensitive' } } },
  ] });
  if (category) where.AND.push({ category: { slug: category } });
  if (availability === 'available') where.AND.push({ availableCopies: { gt: 0 } });
  if (availability === 'unavailable') where.AND.push({ availableCopies: 0 });
  if (availability === 'ebook') where.AND.push({ ebook: { is: { rightsConfirmed: true } } });
  const orderBy = sort === 'recent' ? { createdAt: 'desc' } : sort === 'title' ? { title: 'asc' } : [{ borrowCount: 'desc' }, { viewCount: 'desc' }];
  const [items, total] = await Promise.all([
    prisma.book.findMany({ where, orderBy, skip, take, include: bookInclude }),
    prisma.book.count({ where }),
  ]);
  res.json({ items: items.map(shape), total, page, pages: Math.ceil(total / limit) });
});

r.get('/featured', async (_req, res) => {
  const items = await prisma.book.findMany({ orderBy: [{ borrowCount: 'desc' }, { createdAt: 'desc' }], take: 8, include: bookInclude });
  res.json(items.map(shape));
});

r.get('/recommended', requireAuth, async (req, res) => {
  const uid = req.user.id;
  const [loans, views, wish] = await Promise.all([
    prisma.borrowTransaction.findMany({ where: { userId: uid }, select: { book: { select: { id: true, categoryId: true } } }, take: 20 }),
    prisma.recentView.findMany({ where: { userId: uid }, select: { book: { select: { id: true, categoryId: true } } }, take: 20 }),
    prisma.wishlist.findMany({ where: { userId: uid }, select: { book: { select: { id: true, categoryId: true } } } }),
  ]);
  const seen = new Set([...loans, ...views, ...wish].map((x) => x.book.id));
  const cats = [...new Set([...loans, ...views, ...wish].map((x) => x.book.categoryId))];
  let items = cats.length ? await prisma.book.findMany({ where: { categoryId: { in: cats }, id: { notIn: [...seen] } }, orderBy: { borrowCount: 'desc' }, take: 8, include: bookInclude }) : [];
  if (items.length < 8) {
    const more = await prisma.book.findMany({ where: { id: { notIn: [...seen, ...items.map((i) => i.id)] } }, orderBy: { borrowCount: 'desc' }, take: 8 - items.length, include: bookInclude });
    items = [...items, ...more];
  }
  res.json(items.map(shape));
});

r.get('/recent', requireAuth, async (req, res) => {
  const rows = await prisma.recentView.findMany({ where: { userId: req.user.id }, orderBy: { viewedAt: 'desc' }, take: 8, include: { book: { include: bookInclude } } });
  res.json(rows.map((x) => shape(x.book)));
});

r.get('/:id', optionalAuth, async (req, res) => {
  const book = await prisma.book.findUnique({ where: { id: req.params.id }, include: bookInclude });
  if (!book) throw notFound('Book not found');
  let me = null;
  if (req.user) {
    const uid = req.user.id;
    const [wish, pending, loan] = await Promise.all([
      prisma.wishlist.findUnique({ where: { userId_bookId: { userId: uid, bookId: book.id } } }),
      prisma.borrowRequest.findFirst({ where: { userId: uid, bookId: book.id, status: 'PENDING' } }),
      prisma.borrowTransaction.findFirst({ where: { userId: uid, bookId: book.id, status: { in: ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'] } } }),
    ]);
    me = { wishlisted: !!wish, pendingRequest: !!pending, activeLoan: !!loan };
    await Promise.all([
      prisma.recentView.upsert({ where: { userId_bookId: { userId: uid, bookId: book.id } }, create: { userId: uid, bookId: book.id }, update: { viewedAt: new Date() } }),
      prisma.book.update({ where: { id: book.id }, data: { viewCount: { increment: 1 } } }),
    ]);
  }
  const related = await prisma.book.findMany({ where: { categoryId: book.categoryId, id: { not: book.id } }, take: 4, orderBy: { borrowCount: 'desc' }, include: bookInclude });
  res.json({ ...shape(book), me, related: related.map(shape) });
});

export default r;
