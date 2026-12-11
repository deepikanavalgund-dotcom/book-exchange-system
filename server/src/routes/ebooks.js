import { Router } from 'express';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { notFound, forbidden } from '../utils/errors.js';
import { EBOOK_DIR } from '../utils/upload.js';

const r = Router();
r.use(requireAuth);
const bookSel = { include: { category: true } };

// Only e-books whose distribution rights are confirmed are ever listed or served.
r.get('/', async (req, res) => {
  const q = String(req.query.q || '').slice(0, 100);
  const items = await prisma.ebook.findMany({
    where: { rightsConfirmed: true, ...(q ? { book: { OR: [{ title: { contains: q, mode: 'insensitive' } }, { author: { contains: q, mode: 'insensitive' } }] } } : {}) },
    include: { book: bookSel }, orderBy: { createdAt: 'desc' },
  });
  res.json(items);
});

r.get('/recent', async (req, res) => {
  const rows = await prisma.readingProgress.findMany({ where: { userId: req.user.id }, orderBy: { lastReadAt: 'desc' }, take: 20, include: { ebook: { include: { book: bookSel } } } });
  res.json(rows);
});

async function getReadable(id) {
  const e = await prisma.ebook.findUnique({ where: { id }, include: { book: bookSel } });
  if (!e) throw notFound('E-book not found');
  if (!e.rightsConfirmed) throw forbidden('This title is not available for digital reading');
  return e;
}

r.get('/:id', async (req, res) => {
  const e = await getReadable(req.params.id);
  const [progress, bookmarks] = await Promise.all([
    prisma.readingProgress.findUnique({ where: { userId_ebookId: { userId: req.user.id, ebookId: e.id } } }),
    prisma.bookmark.findMany({ where: { userId: req.user.id, ebookId: e.id }, orderBy: { page: 'asc' } }),
  ]);
  res.json({ ...e, progress, bookmarks });
});

// Streams the PDF to authenticated users only. (Inline, no-store: the reader is for reading, not redistribution.)
r.get('/:id/file', async (req, res) => {
  const e = await getReadable(req.params.id);
  if (/^https:\/\//.test(e.filePath)) return res.redirect(e.filePath);
  const file = path.join(EBOOK_DIR, path.basename(e.filePath));
  if (!fs.existsSync(file)) throw notFound('File missing on server');
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline', 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'cross-origin' });
  fs.createReadStream(file).pipe(res);
});

r.put('/:id/progress', validate(z.object({ page: z.number().int().min(1), totalPages: z.number().int().min(1).optional(), pagesDelta: z.number().int().min(0).max(50).default(0) })), async (req, res) => {
  const e = await getReadable(req.params.id);
  const { page, totalPages, pagesDelta } = req.body;
  const prog = await prisma.readingProgress.upsert({
    where: { userId_ebookId: { userId: req.user.id, ebookId: e.id } },
    create: { userId: req.user.id, ebookId: e.id, page, totalPages, finished: !!totalPages && page >= totalPages },
    update: { page, totalPages: totalPages ?? undefined, finished: !!totalPages && page >= totalPages, lastReadAt: new Date() },
  });
  if (pagesDelta > 0) { // credit pages to today's reading goal (client sends its local day)
    const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.day) ? req.query.day : new Date().toISOString().slice(0, 10);
    await prisma.dailyStudyGoal.upsert({ where: { userId_day: { userId: req.user.id, day } }, create: { userId: req.user.id, day, pagesRead: pagesDelta }, update: { pagesRead: { increment: pagesDelta } } });
  }
  res.json(prog);
});

r.post('/:id/bookmarks', validate(z.object({ page: z.number().int().min(1), note: z.string().trim().max(200).optional() })), async (req, res) => {
  const e = await getReadable(req.params.id);
  const b = await prisma.bookmark.upsert({ where: { userId_ebookId_page: { userId: req.user.id, ebookId: e.id, page: req.body.page } }, create: { userId: req.user.id, ebookId: e.id, ...req.body }, update: { note: req.body.note } });
  res.status(201).json(b);
});
r.delete('/:id/bookmarks/:page', async (req, res) => {
  await prisma.bookmark.deleteMany({ where: { userId: req.user.id, ebookId: req.params.id, page: parseInt(req.params.page) || 0 } });
  res.json({ ok: true });
});

export default r;
