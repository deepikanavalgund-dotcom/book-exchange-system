import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { pageParams } from '../utils/helpers.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const { page, limit, skip, take } = pageParams(req.query);
  const where = { userId: req.user.id, ...(req.query.unread === 'true' ? { read: false } : {}) };
  const [items, total, unread] = await Promise.all([
    prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user.id, read: false } }),
  ]);
  res.json({ items, total, unread, page, pages: Math.ceil(total / limit) });
});
r.post('/read-all', async (req, res) => { await prisma.notification.updateMany({ where: { userId: req.user.id, read: false }, data: { read: true } }); res.json({ ok: true }); });
r.post('/:id/read', async (req, res) => { await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user.id }, data: { read: true } }); res.json({ ok: true }); });
r.delete('/:id', async (req, res) => { await prisma.notification.deleteMany({ where: { id: req.params.id, userId: req.user.id } }); res.json({ ok: true }); });
export default r;
