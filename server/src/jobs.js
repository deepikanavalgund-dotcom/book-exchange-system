import { prisma } from './db.js';
import { notify } from './utils/notify.js';

/** Hourly: due-soon reminders (<= 2 days) and overdue marking/notifications. Each fires once per loan. */
export async function runDueJobs() {
  const now = new Date();
  const soon = new Date(now.getTime() + 2 * 86400000);
  const due = await prisma.borrowTransaction.findMany({ where: { status: 'ACTIVE', reminderSent: false, dueDate: { gt: now, lte: soon } }, include: { book: { select: { title: true } } } });
  for (const l of due) {
    await prisma.borrowTransaction.update({ where: { id: l.id }, data: { reminderSent: true } });
    await notify(l.userId, { type: 'DUE_SOON', title: 'Book due soon', message: `"${l.book.title}" is due on ${l.dueDate.toDateString()}.`, link: '/borrowed' });
  }
  const overdue = await prisma.borrowTransaction.findMany({ where: { status: { in: ['ACTIVE', 'RETURN_REQUESTED', 'OVERDUE'] }, overdueNotified: false, dueDate: { lt: now } }, include: { book: { select: { title: true } } } });
  for (const l of overdue) {
    await prisma.borrowTransaction.update({ where: { id: l.id }, data: { overdueNotified: true, ...(l.status === 'ACTIVE' ? { status: 'OVERDUE' } : {}) } });
    await notify(l.userId, { type: 'OVERDUE', title: 'Book overdue', message: `"${l.book.title}" was due on ${l.dueDate.toDateString()}. Please return it as soon as possible.`, link: '/borrowed' });
  }
  return { reminders: due.length, overdue: overdue.length };
}

export function startJobs() {
  const tick = () => runDueJobs().catch((e) => console.error('due-jobs failed', e.message));
  setTimeout(tick, 5000);
  return setInterval(tick, 3600e3);
}
