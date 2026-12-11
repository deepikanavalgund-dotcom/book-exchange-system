import { prisma } from '../db.js';
import { getIO } from '../socket.js';

/** Persist a notification and push it live over Socket.IO. */
export async function notify(userId, { type, title, message, link }) {
  const n = await prisma.notification.create({ data: { userId, type, title, message, link } });
  getIO()?.to(`user:${userId}`).emit('notification', n);
  return n;
}

export async function notifyMany(userIds, payload) {
  await Promise.all([...new Set(userIds)].map((id) => notify(id, payload)));
}

/** Notify every active administrator. */
export async function notifyAdmins(payload) {
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { id: true } });
  await notifyMany(admins.map((a) => a.id), { ...payload, link: payload.link || '/admin' });
}
