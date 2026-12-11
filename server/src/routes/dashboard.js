import { Router } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { safeDay, shiftDay, activityByDay, streakFrom } from '../utils/studyStats.js';

const r = Router();
r.use(requireAuth);

r.get('/', async (req, res) => {
  const uid = req.user.id; const today = safeDay(req.query.day);
  const [loans, donations, exIn, exOut, notifs, unread, goal, map, finished] = await Promise.all([
    prisma.borrowTransaction.findMany({ where: { userId: uid, status: { in: ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'] } }, orderBy: { dueDate: 'asc' }, include: { book: { include: { category: true } } } }),
    prisma.donation.findMany({ where: { donorId: uid, status: { in: ['PENDING', 'APPROVED'] } }, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.exchangeRequest.findMany({ where: { listing: { ownerId: uid }, status: 'PENDING' }, include: { requester: { select: { name: true } }, listing: { select: { title: true } } }, take: 5 }),
    prisma.exchangeRequest.findMany({ where: { requesterId: uid, status: { in: ['PENDING', 'ACCEPTED'] } }, include: { listing: { select: { title: true } }, book: { select: { title: true } } }, take: 5 }),
    prisma.notification.findMany({ where: { userId: uid }, orderBy: { createdAt: 'desc' }, take: 5 }),
    prisma.notification.count({ where: { userId: uid, read: false } }),
    prisma.dailyStudyGoal.findUnique({ where: { userId_day: { userId: uid, day: today } } }),
    activityByDay(uid, shiftDay(today, -180)),
    prisma.readingProgress.count({ where: { userId: uid, finished: true } }),
  ]);
  const t = map[today] || { minutes: 0, pages: 0, sessions: 0 };
  const goalMinutes = goal?.goalMinutes ?? 120;
  // monthly progress: last 6 calendar months, hours + pages
  const months = {};
  Object.values(map).forEach((m) => { const k = m.day.slice(0, 7); (months[k] ||= { month: k, hours: 0, pages: 0 }); months[k].hours += m.minutes / 60; months[k].pages += m.pages; });
  const monthly = Object.values(months).sort((a, b) => a.month.localeCompare(b.month)).slice(-6).map((m) => ({ ...m, hours: Math.round(m.hours * 10) / 10 }));
  res.json({
    loans, donations, exchanges: { incoming: exIn, outgoing: exOut }, notifications: notifs, unread,
    today: { minutes: t.minutes, goalMinutes, progress: Math.min(100, Math.round((t.minutes / goalMinutes) * 100)), pagesRead: t.pages, sessions: t.sessions },
    stats: { streak: streakFrom(map, today), booksRead: finished, borrowing: loans.length },
    weekly: Array.from({ length: 7 }, (_, i) => { const d = shiftDay(today, i - 6); return { day: d, minutes: map[d]?.minutes || 0, pages: map[d]?.pages || 0 }; }),
    monthly,
  });
});
export default r;
