import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { imageUpload, storeImage } from '../utils/upload.js';
import { publicUser } from '../utils/helpers.js';

const r = Router();
r.use(requireAuth);

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  institution: z.string().trim().max(120).optional(),
  studentId: z.string().trim().max(40).optional(),
});
r.patch('/me', validate(profileSchema), async (req, res) => {
  const u = await prisma.user.update({ where: { id: req.user.id }, data: req.body });
  res.json({ user: publicUser(u) });
});

r.post('/me/avatar', imageUpload, async (req, res) => {
  const url = await storeImage(req.file, 'avatars');
  const u = await prisma.user.update({ where: { id: req.user.id }, data: { avatarUrl: url } });
  res.json({ user: publicUser(u) });
});

export default r;
