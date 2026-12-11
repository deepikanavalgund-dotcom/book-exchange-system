import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { imageUpload, storeImage } from '../utils/upload.js';
import { badRequest, conflict, forbidden, notFound } from '../utils/errors.js';
import { notify, notifyAdmins } from '../utils/notify.js';
import { pageParams } from '../utils/helpers.js';

const r = Router();
r.use(requireAuth);

const listingSchema = z.object({
  title: z.string().trim().min(1).max(200), author: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60), condition: z.enum(['New', 'Like New', 'Good', 'Fair', 'Worn']),
  description: z.string().trim().min(5).max(2000), wantedInReturn: z.string().trim().max(200).optional(),
  type: z.enum(['PEER', 'LIBRARY_MANAGED']).default('PEER'),
});
const ownerSel = { select: { id: true, name: true, avatarUrl: true } };

// Browse listings from other users
r.get('/listings', async (req, res) => {
  const { page, limit, skip, take } = pageParams(req.query);
  const q = String(req.query.q || '').slice(0, 100);
  const where = { status: 'AVAILABLE', ownerId: { not: req.user.id }, ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { author: { contains: q, mode: 'insensitive' } }] } : {}) };
  const [items, total] = await Promise.all([
    prisma.exchangeListing.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take, include: { owner: ownerSel } }),
    prisma.exchangeListing.count({ where }),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

r.get('/listings/mine', async (req, res) => {
  res.json(await prisma.exchangeListing.findMany({ where: { ownerId: req.user.id }, orderBy: { createdAt: 'desc' }, include: { _count: { select: { requests: true } } } }));
});

r.post('/listings', imageUpload, async (req, res) => {
  const p = listingSchema.safeParse(req.body);
  if (!p.success) throw badRequest(`${p.error.issues[0].path[0]}: ${p.error.issues[0].message}`);
  const imageUrl = req.file ? await storeImage(req.file, 'exchange') : null;
  const l = await prisma.exchangeListing.create({ data: { ...p.data, ownerId: req.user.id, imageUrl } });
  res.status(201).json(l);
});

r.delete('/listings/:id', async (req, res) => {
  const upd = await prisma.exchangeListing.updateMany({ where: { id: req.params.id, ownerId: req.user.id, status: { in: ['AVAILABLE', 'RESERVED'] } }, data: { status: 'WITHDRAWN' } });
  if (!upd.count) throw notFound('Listing not found');
  await prisma.exchangeRequest.updateMany({ where: { listingId: req.params.id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
  res.json({ ok: true });
});

const reqSchema = z.object({
  listingId: z.string().optional(), bookId: z.string().optional(),
  offeredTitle: z.string().trim().min(1).max(200), offeredAuthor: z.string().trim().max(120).optional(),
  offeredCondition: z.string().trim().max(40).optional(), message: z.string().trim().max(500).optional(),
}).refine((v) => !!v.listingId !== !!v.bookId, 'Provide either listingId (peer exchange) or bookId (library exchange)');

r.post('/requests', validate(reqSchema), async (req, res) => {
  const b = req.body;
  const uid = req.user.id;
  if (b.listingId) {
    const listing = await prisma.exchangeListing.findUnique({ where: { id: b.listingId } });
    if (!listing || listing.status !== 'AVAILABLE') throw notFound('This listing is no longer available');
    if (listing.ownerId === uid) throw badRequest('You cannot request your own listing');
    const dup = await prisma.exchangeRequest.findFirst({ where: { listingId: listing.id, requesterId: uid, status: 'PENDING' } });
    if (dup) throw conflict('You already sent a request for this listing');
    const er = await prisma.exchangeRequest.create({ data: { requesterId: uid, listingId: listing.id, type: listing.type, offeredTitle: b.offeredTitle, offeredAuthor: b.offeredAuthor, offeredCondition: b.offeredCondition, message: b.message } });
    await notify(listing.ownerId, { type: 'EXCHANGE_RECEIVED', title: 'Exchange request received', message: `${req.user.name} offered "${b.offeredTitle}" for "${listing.title}".`, link: '/exchange' });
    if (listing.type === 'LIBRARY_MANAGED') await notifyAdmins({ type: 'EXCHANGE_REQUEST', title: 'Library-managed exchange', message: `New request on "${listing.title}".`, link: '/admin/requests' });
    return res.status(201).json(er);
  }
  const book = await prisma.book.findUnique({ where: { id: b.bookId } });
  if (!book) throw notFound('Book not found');
  const er = await prisma.exchangeRequest.create({ data: { requesterId: uid, bookId: book.id, type: 'LIBRARY_MANAGED', offeredTitle: b.offeredTitle, offeredAuthor: b.offeredAuthor, offeredCondition: b.offeredCondition, message: b.message } });
  await notifyAdmins({ type: 'EXCHANGE_REQUEST', title: 'Library exchange request', message: `${req.user.name} wants to swap "${b.offeredTitle}" for "${book.title}".`, link: '/admin/requests' });
  res.status(201).json(er);
});

// Incoming (for my listings) and outgoing (my requests) + history
r.get('/requests', async (req, res) => {
  const uid = req.user.id;
  const inc = { include: { requester: ownerSel, listing: true, book: true } };
  const [incoming, outgoing] = await Promise.all([
    prisma.exchangeRequest.findMany({ where: { listing: { ownerId: uid } }, orderBy: { createdAt: 'desc' }, ...inc }),
    prisma.exchangeRequest.findMany({ where: { requesterId: uid }, orderBy: { createdAt: 'desc' }, include: { listing: { include: { owner: ownerSel } }, book: true } }),
  ]);
  res.json({ incoming, outgoing });
});

async function ownerDecision(req, res, accept) {
  const er = await prisma.exchangeRequest.findUnique({ where: { id: req.params.id }, include: { listing: true } });
  if (!er?.listing) throw notFound('Request not found');
  if (er.listing.ownerId !== req.user.id) throw forbidden('Only the book owner can respond');
  if (er.type === 'LIBRARY_MANAGED') throw forbidden('Library-managed exchanges are decided by the library staff');
  if (er.status !== 'PENDING') throw conflict('This request was already handled');
  await prisma.$transaction(async (tx) => {
    await tx.exchangeRequest.update({ where: { id: er.id }, data: { status: accept ? 'ACCEPTED' : 'REJECTED' } });
    if (accept) {
      await tx.exchangeListing.update({ where: { id: er.listingId }, data: { status: 'RESERVED' } });
      await tx.exchangeRequest.updateMany({ where: { listingId: er.listingId, status: 'PENDING', id: { not: er.id } }, data: { status: 'REJECTED', adminNote: 'Another offer was accepted' } });
    }
  });
  const word = accept ? 'accepted' : 'declined';
  await notify(er.requesterId, { type: accept ? 'EXCHANGE_ACCEPTED' : 'EXCHANGE_REJECTED', title: `Exchange ${word}`, message: `${req.user.name} ${word} your offer for "${er.listing.title}".`, link: '/exchange' });
  await notify(req.user.id, { type: 'EXCHANGE_UPDATE', title: `You ${word} an exchange`, message: `Offer of "${er.offeredTitle}" for "${er.listing.title}" ${word}.`, link: '/exchange' });
  res.json({ ok: true });
}
r.post('/requests/:id/accept', (req, res) => ownerDecision(req, res, true));
r.post('/requests/:id/reject', (req, res) => ownerDecision(req, res, false));

r.post('/requests/:id/complete', async (req, res) => {
  const er = await prisma.exchangeRequest.findUnique({ where: { id: req.params.id }, include: { listing: true } });
  if (!er?.listing || er.listing.ownerId !== req.user.id) throw notFound('Request not found');
  if (er.type !== 'PEER') throw forbidden('Library-managed exchanges are completed by library staff');
  if (er.status !== 'ACCEPTED') throw conflict('Only accepted exchanges can be completed');
  await prisma.$transaction([
    prisma.exchangeRequest.update({ where: { id: er.id }, data: { status: 'COMPLETED' } }),
    prisma.exchangeListing.update({ where: { id: er.listingId }, data: { status: 'EXCHANGED' } }),
  ]);
  await notify(er.requesterId, { type: 'EXCHANGE_COMPLETED', title: 'Exchange completed', message: `Your exchange for "${er.listing.title}" is complete. Happy reading!`, link: '/exchange' });
  res.json({ ok: true });
});

r.delete('/requests/:id', async (req, res) => {
  const upd = await prisma.exchangeRequest.updateMany({ where: { id: req.params.id, requesterId: req.user.id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
  if (!upd.count) throw notFound('Pending request not found');
  res.json({ ok: true });
});

export default r;
