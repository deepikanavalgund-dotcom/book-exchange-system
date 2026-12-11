import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { audit } from '../utils/audit.js';
import { notify } from '../utils/notify.js';
import { syncCounts, notifyIfRestocked, newBarcode } from '../utils/inventory.js';
import { slugify, addDays, pageParams } from '../utils/helpers.js';
import { imageUpload, pdfUpload, storeImage, storePdf } from '../utils/upload.js';

const r = Router();
r.use(requireAdmin); // every route below is admin-only, enforced server-side per request from the DB role

const ACTIVE_LOAN = ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'];

// ---------------- Stats & analytics ----------------
r.get('/stats', async (_req, res) => {
  const [users, books, agg, borrowed, pendingDonations, pendingBorrow, pendingReturns, activeExchanges, overdue] = await Promise.all([
    prisma.user.count(), prisma.book.count(), prisma.book.aggregate({ _sum: { availableCopies: true, totalCopies: true } }),
    prisma.borrowTransaction.count({ where: { status: { in: ACTIVE_LOAN } } }),
    prisma.donation.count({ where: { status: 'PENDING' } }), prisma.borrowRequest.count({ where: { status: 'PENDING' } }),
    prisma.borrowTransaction.count({ where: { status: 'RETURN_REQUESTED' } }),
    prisma.exchangeRequest.count({ where: { status: { in: ['PENDING', 'ACCEPTED'] } } }),
    prisma.borrowTransaction.count({ where: { OR: [{ status: 'OVERDUE' }, { status: { in: ['ACTIVE', 'RETURN_REQUESTED'] }, dueDate: { lt: new Date() } }] } }),
  ]);
  res.json({ users, books, totalCopies: agg._sum.totalCopies || 0, availableCopies: agg._sum.availableCopies || 0, borrowed, pendingDonations, pendingBorrow, pendingReturns, activeExchanges, overdue });
});

r.get('/analytics', async (_req, res) => {
  const from = new Date(); from.setMonth(from.getMonth() - 11); from.setDate(1); from.setHours(0, 0, 0, 0);
  const since30 = new Date(Date.now() - 30 * 86400000);
  const [registrations, borrowing, donationMonthly, topBooks, catGroups, cats, donationStatus, borrowStatus, sessions30, activeStudiers, ebookReaders, listings, completedExchanges] = await Promise.all([
    prisma.$queryRaw`SELECT to_char(date_trunc('month',"createdAt"),'YYYY-MM') AS month, count(*)::int AS count FROM "User" WHERE "createdAt" >= ${from} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`SELECT to_char(date_trunc('month',"borrowedAt"),'YYYY-MM') AS month, count(*)::int AS count FROM "BorrowTransaction" WHERE "borrowedAt" >= ${from} GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw`SELECT to_char(date_trunc('month',"createdAt"),'YYYY-MM') AS month, count(*)::int AS count FROM "Donation" WHERE "createdAt" >= ${from} GROUP BY 1 ORDER BY 1`,
    prisma.book.findMany({ orderBy: { borrowCount: 'desc' }, take: 10, select: { id: true, title: true, author: true, borrowCount: true } }),
    prisma.book.groupBy({ by: ['categoryId'], _sum: { borrowCount: true }, _count: true }),
    prisma.category.findMany(),
    prisma.donation.groupBy({ by: ['status'], _count: true }),
    prisma.borrowTransaction.groupBy({ by: ['status'], _count: true }),
    prisma.studySession.aggregate({ where: { startedAt: { gte: since30 }, kind: 'FOCUS', completed: true }, _sum: { minutes: true }, _count: true }),
    prisma.studySession.groupBy({ by: ['userId'], where: { startedAt: { gte: since30 } } }),
    prisma.readingProgress.count({ where: { lastReadAt: { gte: since30 } } }),
    prisma.exchangeListing.count(), prisma.exchangeRequest.count({ where: { status: 'COMPLETED' } }),
  ]);
  res.json({
    registrations, borrowing, donationMonthly, topBooks,
    popularCategories: catGroups.map((g) => ({ name: cats.find((c) => c.id === g.categoryId)?.name || '?', borrows: g._sum.borrowCount || 0, books: g._count })).sort((a, b) => b.borrows - a.borrows),
    donationStatus: donationStatus.map((d) => ({ status: d.status, count: d._count })),
    borrowStatus: borrowStatus.map((d) => ({ status: d.status, count: d._count })),
    engagement: { focusSessions30d: sessions30._count, focusHours30d: Math.round(((sessions30._sum.minutes || 0) / 60) * 10) / 10, activeStudyUsers30d: activeStudiers.length, ebookReaders30d: ebookReaders, exchangeListings: listings, completedExchanges },
  });
});

// ---------------- Users ----------------
r.get('/users', async (req, res) => {
  const { page, limit, skip, take } = pageParams(req.query);
  const q = String(req.query.q || '').slice(0, 100);
  const where = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : {};
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take, select: { id: true, name: true, email: true, avatarUrl: true, role: true, isActive: true, emailVerified: true, createdAt: true, lastLoginAt: true } }),
    prisma.user.count({ where }),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

r.get('/users/:id', async (req, res) => {
  const u = await prisma.user.findUnique({ where: { id: req.params.id }, select: { id: true, name: true, email: true, avatarUrl: true, role: true, isActive: true, emailVerified: true, bio: true, institution: true, studentId: true, createdAt: true, lastLoginAt: true, _count: { select: { loans: true, donations: true, listings: true, sessions: true } } } });
  if (!u) throw notFound('User not found');
  const loans = await prisma.borrowTransaction.findMany({ where: { userId: u.id }, orderBy: { borrowedAt: 'desc' }, take: 10, include: { book: { select: { title: true } } } });
  res.json({ ...u, loans });
});

r.patch('/users/:id', validate(z.object({ isActive: z.boolean().optional(), role: z.enum(['USER', 'ADMIN']).optional() })), async (req, res) => {
  if (req.params.id === req.user.id) throw badRequest('You cannot change your own role or active status');
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  const u = await prisma.user.update({ where: { id: target.id }, data: req.body, select: { id: true, name: true, role: true, isActive: true } });
  await audit(req, 'USER_UPDATE', 'User', target.id, { changes: req.body, email: target.email });
  res.json(u);
});

// ---------------- Categories ----------------
r.post('/categories', validate(z.object({ name: z.string().trim().min(2).max(60) })), async (req, res) => {
  const c = await prisma.category.create({ data: { name: req.body.name, slug: slugify(req.body.name) } });
  await audit(req, 'CATEGORY_CREATE', 'Category', c.id, { name: c.name }); res.status(201).json(c);
});
r.patch('/categories/:id', validate(z.object({ name: z.string().trim().min(2).max(60) })), async (req, res) => {
  const c = await prisma.category.update({ where: { id: req.params.id }, data: { name: req.body.name, slug: slugify(req.body.name) } });
  await audit(req, 'CATEGORY_UPDATE', 'Category', c.id, { name: c.name }); res.json(c);
});
r.delete('/categories/:id', async (req, res) => {
  const n = await prisma.book.count({ where: { categoryId: req.params.id } });
  if (n) throw conflict(`Category still has ${n} book(s). Move or delete them first.`);
  await prisma.category.delete({ where: { id: req.params.id } });
  await audit(req, 'CATEGORY_DELETE', 'Category', req.params.id); res.json({ ok: true });
});

// ---------------- Books & inventory ----------------
const bookSchema = z.object({
  title: z.string().trim().min(1).max(200), author: z.string().trim().min(1).max(120), authorBio: z.string().trim().max(1500).optional(),
  isbn: z.string().trim().max(20).regex(/^[0-9Xx-]*$/, 'ISBN may contain digits, X and hyphens only').optional().transform((v) => v || undefined),
  description: z.string().trim().max(5000).default(''), publisher: z.string().trim().max(120).optional(),
  publishedYear: z.coerce.number().int().min(1000).max(2100).optional().or(z.literal('').transform(() => undefined)),
  pages: z.coerce.number().int().min(1).max(20000).optional().or(z.literal('').transform(() => undefined)),
  language: z.string().trim().max(40).default('English'), categoryId: z.string().min(1), copies: z.coerce.number().int().min(0).max(100).default(1),
  coverUrl: z.string().url().max(500).optional().or(z.literal('').transform(() => undefined)),
});

r.get('/books', async (req, res) => {
  const { page, limit, skip, take } = pageParams(req.query);
  const q = String(req.query.q || '').slice(0, 100);
  const where = q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { author: { contains: q, mode: 'insensitive' } }, { isbn: { contains: q } }] } : {};
  const [items, total] = await Promise.all([
    prisma.book.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take, include: { category: true, ebook: true } }),
    prisma.book.count({ where }),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

r.post('/books', imageUpload, async (req, res) => {
  const p = bookSchema.safeParse(req.body);
  if (!p.success) throw badRequest(`${p.error.issues[0].path[0]}: ${p.error.issues[0].message}`);
  const { copies, ...data } = p.data;
  if (req.file) data.coverUrl = await storeImage(req.file, 'covers');
  const book = await prisma.$transaction(async (tx) => {
    const b = await tx.book.create({ data });
    if (copies) await tx.bookCopy.createMany({ data: Array.from({ length: copies }, () => ({ bookId: b.id, barcode: newBarcode() })) });
    await syncCounts(tx, b.id);
    return tx.book.findUnique({ where: { id: b.id }, include: { category: true } });
  });
  await audit(req, 'BOOK_CREATE', 'Book', book.id, { title: book.title });
  res.status(201).json(book);
});

r.patch('/books/:id', imageUpload, async (req, res) => {
  const p = bookSchema.omit({ copies: true }).partial().safeParse(req.body);
  if (!p.success) throw badRequest(`${p.error.issues[0].path[0]}: ${p.error.issues[0].message}`);
  const data = p.data;
  if (req.file) data.coverUrl = await storeImage(req.file, 'covers');
  const book = await prisma.book.update({ where: { id: req.params.id }, data, include: { category: true } });
  await audit(req, 'BOOK_UPDATE', 'Book', book.id, { fields: Object.keys(data) });
  res.json(book);
});

r.delete('/books/:id', async (req, res) => {
  const active = await prisma.borrowTransaction.count({ where: { bookId: req.params.id, status: { in: ACTIVE_LOAN } } });
  if (active) throw conflict('This book has active loans and cannot be deleted');
  const b = await prisma.book.findUnique({ where: { id: req.params.id } });
  if (!b) throw notFound('Book not found');
  await prisma.book.delete({ where: { id: b.id } });
  await audit(req, 'BOOK_DELETE', 'Book', b.id, { title: b.title });
  res.json({ ok: true });
});

r.get('/books/:id/copies', async (req, res) => res.json(await prisma.bookCopy.findMany({ where: { bookId: req.params.id }, orderBy: { createdAt: 'asc' } })));

r.post('/books/:id/copies', validate(z.object({ count: z.number().int().min(1).max(50).default(1), condition: z.string().trim().max(30).default('Good'), source: z.enum(['PURCHASED', 'DONATED']).default('PURCHASED') })), async (req, res) => {
  const id = req.params.id; let counts;
  await prisma.$transaction(async (tx) => {
    if (!(await tx.book.findUnique({ where: { id } }))) throw notFound('Book not found');
    await tx.bookCopy.createMany({ data: Array.from({ length: req.body.count }, () => ({ bookId: id, barcode: newBarcode(), condition: req.body.condition, source: req.body.source })) });
    counts = await syncCounts(tx, id);
  });
  await notifyIfRestocked(id, counts);
  await audit(req, 'INVENTORY_ADD', 'Book', id, { count: req.body.count });
  res.status(201).json({ ok: true, ...counts });
});

r.patch('/copies/:id', validate(z.object({ status: z.enum(['AVAILABLE', 'MAINTENANCE', 'LOST']).optional(), condition: z.string().trim().max(30).optional() })), async (req, res) => {
  const copy = await prisma.bookCopy.findUnique({ where: { id: req.params.id } });
  if (!copy) throw notFound('Copy not found');
  if (copy.status === 'BORROWED' && req.body.status) throw conflict('Copy is on loan. Confirm its return first.');
  let counts;
  await prisma.$transaction(async (tx) => { await tx.bookCopy.update({ where: { id: copy.id }, data: req.body }); counts = await syncCounts(tx, copy.bookId); });
  await notifyIfRestocked(copy.bookId, counts);
  await audit(req, 'INVENTORY_UPDATE', 'BookCopy', copy.id, req.body);
  res.json({ ok: true });
});

// E-book: PDF upload; the library must explicitly confirm distribution rights.
r.post('/books/:id/ebook', pdfUpload, async (req, res) => {
  const p = z.object({ rightsConfirmed: z.enum(['true']), rightsNote: z.string().trim().min(5).max(500) }).safeParse(req.body);
  if (!p.success) throw badRequest('You must confirm distribution rights and describe them (e.g. "Public domain", "Licensed from X until 2030")');
  const filePath = await storePdf(req.file);
  const e = await prisma.ebook.upsert({ where: { bookId: req.params.id }, create: { bookId: req.params.id, filePath, rightsConfirmed: true, rightsNote: p.data.rightsNote }, update: { filePath, rightsConfirmed: true, rightsNote: p.data.rightsNote } });
  await audit(req, 'EBOOK_UPLOAD', 'Ebook', e.id, { bookId: req.params.id, rights: p.data.rightsNote });
  res.status(201).json(e);
});
r.delete('/books/:id/ebook', async (req, res) => { await prisma.ebook.deleteMany({ where: { bookId: req.params.id } }); await audit(req, 'EBOOK_DELETE', 'Ebook', req.params.id); res.json({ ok: true }); });

// ---------------- Donations ----------------
r.get('/donations', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  res.json(await prisma.donation.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: { donor: { select: { id: true, name: true, email: true } } } }));
});

r.post('/donations/:id/approve', validate(z.object({ categoryId: z.string().optional(), adminNote: z.string().trim().max(500).optional() })), async (req, res) => {
  const d = await prisma.donation.findUnique({ where: { id: req.params.id } });
  if (!d) throw notFound('Donation not found');
  if (d.status !== 'PENDING') throw conflict('Donation was already handled');
  const categoryId = req.body.categoryId || d.categoryId;
  if (!categoryId) throw badRequest('Choose a category for this book');
  const book = await prisma.$transaction(async (tx) => {
    let b = await tx.book.findFirst({ where: { title: { equals: d.title, mode: 'insensitive' }, author: { equals: d.author, mode: 'insensitive' } } });
    if (!b) b = await tx.book.create({ data: { title: d.title, author: d.author, description: d.description, coverUrl: d.coverUrl, categoryId } });
    await tx.donation.update({ where: { id: d.id }, data: { status: 'APPROVED', bookId: b.id, adminNote: req.body.adminNote } });
    return b;
  });
  await notify(d.donorId, { type: 'DONATION_APPROVED', title: 'Donation approved 🎉', message: `Thank you! "${d.title}" was approved. Please hand it over to the library; it goes live once received.`, link: '/donate' });
  await audit(req, 'DONATION_APPROVE', 'Donation', d.id, { bookId: book.id });
  res.json({ ok: true });
});
r.post('/donations/:id/reject', validate(z.object({ adminNote: z.string().trim().min(3).max(500) })), async (req, res) => {
  const u = await prisma.donation.updateMany({ where: { id: req.params.id, status: 'PENDING' }, data: { status: 'REJECTED', adminNote: req.body.adminNote } });
  if (!u.count) throw conflict('Donation not found or already handled');
  const d = await prisma.donation.findUnique({ where: { id: req.params.id } });
  await notify(d.donorId, { type: 'DONATION_REJECTED', title: 'Donation not accepted', message: `"${d.title}" was not accepted: ${req.body.adminNote}`, link: '/donate' });
  await audit(req, 'DONATION_REJECT', 'Donation', d.id, { note: req.body.adminNote }); res.json({ ok: true });
});
r.post('/donations/:id/receive', async (req, res) => {
  const d = await prisma.donation.findUnique({ where: { id: req.params.id } });
  if (!d || d.status !== 'APPROVED' || !d.bookId) throw conflict('Only approved donations can be marked received');
  let counts;
  await prisma.$transaction(async (tx) => {
    await tx.donation.update({ where: { id: d.id }, data: { status: 'RECEIVED' } });
    await tx.bookCopy.create({ data: { bookId: d.bookId, barcode: newBarcode(), condition: d.condition, source: 'DONATED' } });
    counts = await syncCounts(tx, d.bookId);
  });
  await notifyIfRestocked(d.bookId, counts);
  await notify(d.donorId, { type: 'DONATION_RECEIVED', title: 'Donation received', message: `"${d.title}" is now on our shelves. Thank you for giving back!`, link: `/library/${d.bookId}` });
  await audit(req, 'DONATION_RECEIVE', 'Donation', d.id); res.json({ ok: true });
});

// ---------------- Borrow requests & loans ----------------
r.get('/borrow-requests', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  res.json(await prisma.borrowRequest.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: { user: { select: { id: true, name: true, email: true } }, book: { select: { id: true, title: true, availableCopies: true } } } }));
});

r.post('/borrow-requests/:id/approve', validate(z.object({ days: z.number().int().min(1).max(60).optional() })), async (req, res) => {
  let loan, book, counts;
  await prisma.$transaction(async (tx) => {
    const br = await tx.borrowRequest.findUnique({ where: { id: req.params.id }, include: { book: true } });
    if (!br) throw notFound('Request not found');
    if (br.status !== 'PENDING') throw conflict('Request was already handled');
    const copy = await tx.bookCopy.findFirst({ where: { bookId: br.bookId, status: 'AVAILABLE' } });
    if (!copy) throw conflict('No copy is available right now');
    const claimed = await tx.bookCopy.updateMany({ where: { id: copy.id, status: 'AVAILABLE' }, data: { status: 'BORROWED' } }); // atomic claim, prevents double-lending
    if (!claimed.count) throw conflict('That copy was just taken, please retry');
    await tx.borrowRequest.update({ where: { id: br.id }, data: { status: 'APPROVED' } });
    loan = await tx.borrowTransaction.create({ data: { requestId: br.id, userId: br.userId, bookId: br.bookId, copyId: copy.id, dueDate: addDays(new Date(), req.body.days || br.days) } });
    await tx.book.update({ where: { id: br.bookId }, data: { borrowCount: { increment: 1 } } });
    counts = await syncCounts(tx, br.bookId); book = br.book;
  });
  await notify(loan.userId, { type: 'BORROW_APPROVED', title: 'Borrow request approved', message: `"${book.title}" is yours until ${loan.dueDate.toDateString()}. Collect it from the library desk.`, link: '/borrowed' });
  await audit(req, 'BORROW_APPROVE', 'BorrowRequest', req.params.id, { loanId: loan.id });
  res.json(loan);
});
r.post('/borrow-requests/:id/reject', validate(z.object({ adminNote: z.string().trim().min(3).max(500) })), async (req, res) => {
  const u = await prisma.borrowRequest.updateMany({ where: { id: req.params.id, status: 'PENDING' }, data: { status: 'REJECTED', adminNote: req.body.adminNote } });
  if (!u.count) throw conflict('Request not found or already handled');
  const br = await prisma.borrowRequest.findUnique({ where: { id: req.params.id }, include: { book: true } });
  await notify(br.userId, { type: 'BORROW_REJECTED', title: 'Borrow request declined', message: `"${br.book.title}": ${req.body.adminNote}`, link: '/borrowed' });
  await audit(req, 'BORROW_REJECT', 'BorrowRequest', br.id); res.json({ ok: true });
});

r.get('/loans', async (req, res) => {
  const s = String(req.query.status || '');
  const where = s === 'open' ? { status: { in: ACTIVE_LOAN } } : s ? { status: s } : {};
  res.json(await prisma.borrowTransaction.findMany({ where, orderBy: { dueDate: 'asc' }, take: 200, include: { user: { select: { id: true, name: true, email: true } }, book: { select: { id: true, title: true } }, copy: { select: { barcode: true } } } }));
});

r.post('/loans/:id/confirm-return', validate(z.object({ conditionNote: z.string().trim().max(300).optional() })), async (req, res) => {
  let loan, counts;
  await prisma.$transaction(async (tx) => {
    loan = await tx.borrowTransaction.findUnique({ where: { id: req.params.id }, include: { book: true } });
    if (!loan) throw notFound('Loan not found');
    if (!ACTIVE_LOAN.includes(loan.status)) throw conflict('Loan is already closed');
    await tx.borrowTransaction.update({ where: { id: loan.id }, data: { status: 'RETURNED', returnedAt: new Date() } });
    await tx.returnRecord.create({ data: { transactionId: loan.id, receivedById: req.user.id, conditionNote: req.body.conditionNote } });
    await tx.bookCopy.update({ where: { id: loan.copyId }, data: { status: 'AVAILABLE' } });
    counts = await syncCounts(tx, loan.bookId);
  });
  await notifyIfRestocked(loan.bookId, counts);
  await notify(loan.userId, { type: 'RETURN_CONFIRMED', title: 'Return confirmed', message: `Thanks for returning "${loan.book.title}".`, link: '/borrowed' });
  await audit(req, 'RETURN_CONFIRM', 'BorrowTransaction', loan.id); res.json({ ok: true });
});

// ---------------- Exchanges (monitor + library-managed decisions) ----------------
r.get('/exchanges', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  res.json(await prisma.exchangeRequest.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: { requester: { select: { id: true, name: true, email: true } }, listing: { include: { owner: { select: { id: true, name: true } } } }, book: { select: { id: true, title: true } } } }));
});

async function libraryDecision(req, res, status) {
  const er = await prisma.exchangeRequest.findUnique({ where: { id: req.params.id }, include: { listing: true, book: true } });
  if (!er) throw notFound('Request not found');
  if (er.type !== 'LIBRARY_MANAGED') throw badRequest('Peer-to-peer exchanges are decided by the owner; admins monitor only');
  const allowed = { ACCEPTED: ['PENDING'], REJECTED: ['PENDING'], COMPLETED: ['ACCEPTED'] }[status];
  if (!allowed.includes(er.status)) throw conflict(`Cannot move from ${er.status} to ${status}`);
  await prisma.exchangeRequest.update({ where: { id: er.id }, data: { status, adminNote: req.body?.adminNote } });
  if (status === 'ACCEPTED' && er.listingId) await prisma.exchangeListing.update({ where: { id: er.listingId }, data: { status: 'RESERVED' } });
  if (status === 'COMPLETED' && er.listingId) await prisma.exchangeListing.update({ where: { id: er.listingId }, data: { status: 'EXCHANGED' } });
  const label = er.listing?.title || er.book?.title;
  const word = { ACCEPTED: 'approved', REJECTED: 'declined', COMPLETED: 'completed' }[status];
  await notify(er.requesterId, { type: `EXCHANGE_${status}`, title: `Library exchange ${word}`, message: `Your exchange for "${label}" was ${word} by the library.`, link: '/exchange' });
  if (er.listing) await notify(er.listing.ownerId, { type: `EXCHANGE_${status}`, title: `Library exchange ${word}`, message: `The exchange for "${label}" was ${word} by the library.`, link: '/exchange' });
  await audit(req, `EXCHANGE_${status}`, 'ExchangeRequest', er.id); res.json({ ok: true });
}
const note = validate(z.object({ adminNote: z.string().trim().max(500).optional() }));
r.post('/exchanges/:id/approve', note, (q, s) => libraryDecision(q, s, 'ACCEPTED'));
r.post('/exchanges/:id/reject', note, (q, s) => libraryDecision(q, s, 'REJECTED'));
r.post('/exchanges/:id/complete', note, (q, s) => libraryDecision(q, s, 'COMPLETED'));
r.get('/listings', async (_req, res) => res.json(await prisma.exchangeListing.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { owner: { select: { id: true, name: true } }, _count: { select: { requests: true } } } })));
r.delete('/listings/:id', async (req, res) => { await prisma.exchangeListing.update({ where: { id: req.params.id }, data: { status: 'WITHDRAWN' } }); await audit(req, 'LISTING_REMOVE', 'ExchangeListing', req.params.id); res.json({ ok: true }); });

// ---------------- Admin notification center extras ----------------
r.get('/messages', async (_req, res) => res.json(await prisma.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 100 })));
r.get('/audit', async (req, res) => {
  const { page, limit, skip, take } = pageParams(req.query);
  const [items, total] = await Promise.all([prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip, take, include: { actor: { select: { name: true, email: true } } } }), prisma.auditLog.count()]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

export default r;
