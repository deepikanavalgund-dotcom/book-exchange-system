import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { imageUpload, storeImage } from '../utils/upload.js';
import { badRequest } from '../utils/errors.js';
import { notifyAdmins } from '../utils/notify.js';

const r = Router();
r.use(requireAuth);

const schema = z.object({
  title: z.string().trim().min(1).max(200), author: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60), condition: z.enum(['New', 'Like New', 'Good', 'Fair', 'Worn']),
  description: z.string().trim().min(10).max(2000),
});

// multipart/form-data: fields + "image" file. Multer runs first, then zod validates the text fields.
r.post('/', imageUpload, async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) throw badRequest(`${parsed.error.issues[0].path[0]}: ${parsed.error.issues[0].message}`);
  if (!req.file) throw badRequest('Please upload a cover image');
  const d = parsed.data;
  const cat = await prisma.category.findFirst({ where: { OR: [{ name: d.category }, { slug: d.category }] } });
  const coverUrl = await storeImage(req.file, 'donations');
  const donation = await prisma.donation.create({ data: { donorId: req.user.id, title: d.title, author: d.author, categoryId: cat?.id, categoryName: cat?.name || d.category, condition: d.condition, description: d.description, coverUrl } });
  await notifyAdmins({ type: 'DONATION_SUBMITTED', title: 'New donation request', message: `${req.user.name} offered "${d.title}".`, link: '/admin/requests' });
  res.status(201).json(donation);
});

r.get('/mine', async (req, res) => {
  res.json(await prisma.donation.findMany({ where: { donorId: req.user.id }, orderBy: { createdAt: 'desc' } }));
});
export default r;
