import { prisma } from '../db.js';
export async function audit(req, action, entity, entityId, meta) {
  try {
    await prisma.auditLog.create({ data: { actorId: req.user?.id, action, entity, entityId, meta, ip: req.ip } });
  } catch (e) { console.error('audit failed', e.message); }
}
