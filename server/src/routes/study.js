import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { notFound } from '../utils/errors.js';
import { safeDay, shiftDay, activityByDay, streakFrom } from '../utils/studyStats.js';

const r = Router();
r.use(requireAuth);
const dayField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

// ---- subjects ----
r.get('/subjects', async (req, res) => res.json(await prisma.studySubject.findMany({ where: { userId: req.user.id }, orderBy: { name: 'asc' } })));
r.post('/subjects', validate(z.object({ name: z.string().trim().min(1).max(40), color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#5b3df5') })), async (req, res) => {
  const s = await prisma.studySubject.upsert({ where: { userId_name: { userId: req.user.id, name: req.body.name } }, create: { ...req.body, userId: req.user.id }, update: { color: req.body.color } });
  res.status(201).json(s);
});
r.delete('/subjects/:id', async (req, res) => { await prisma.studySubject.deleteMany({ where: { id: req.params.id, userId: req.user.id } }); res.json({ ok: true }); });

// ---- focus sessions ----
r.post('/sessions', validate(z.object({ kind: z.enum(['FOCUS', 'SHORT_BREAK', 'LONG_BREAK']).default('FOCUS'), minutes: z.number().int().min(1).max(180), completed: z.boolean().default(true), subjectId: z.string().optional(), day: dayField })), async (req, res) => {
  const { day, subjectId, ...rest } = req.body;
  if (subjectId) { const ok = await prisma.studySubject.findFirst({ where: { id: subjectId, userId: req.user.id } }); if (!ok) throw notFound('Subject not found'); }
  const s = await prisma.studySession.create({ data: { ...rest, subjectId, userId: req.user.id, day: safeDay(day) } });
  res.status(201).json(s);
});
r.get('/sessions', async (req, res) => {
  res.json(await prisma.studySession.findMany({ where: { userId: req.user.id }, orderBy: { startedAt: 'desc' }, take: Math.min(100, parseInt(req.query.limit) || 30), include: { subject: true } }));
});

// ---- daily goals ----
r.get('/goal', async (req, res) => {
  const day = safeDay(req.query.day);
  const g = await prisma.dailyStudyGoal.findUnique({ where: { userId_day: { userId: req.user.id, day } } });
  if (g) return res.json(g);
  const last = await prisma.dailyStudyGoal.findFirst({ where: { userId: req.user.id }, orderBy: { day: 'desc' } }); // carry yesterday's targets forward
  res.json({ day, goalMinutes: last?.goalMinutes ?? 120, readingGoalPages: last?.readingGoalPages ?? 20, pagesRead: 0 });
});
r.put('/goal', validate(z.object({ day: dayField, goalMinutes: z.number().int().min(5).max(960).optional(), readingGoalPages: z.number().int().min(1).max(1000).optional(), pagesRead: z.number().int().min(0).max(5000).optional() })), async (req, res) => {
  const { day, ...data } = req.body; const d = safeDay(day);
  res.json(await prisma.dailyStudyGoal.upsert({ where: { userId_day: { userId: req.user.id, day: d } }, create: { userId: req.user.id, day: d, ...data }, update: data }));
});
r.post('/pages', validate(z.object({ day: dayField, pages: z.number().int().min(1).max(500) })), async (req, res) => {
  const d = safeDay(req.body.day);
  res.json(await prisma.dailyStudyGoal.upsert({ where: { userId_day: { userId: req.user.id, day: d } }, create: { userId: req.user.id, day: d, pagesRead: req.body.pages }, update: { pagesRead: { increment: req.body.pages } } }));
});

// ---- tasks ----
r.get('/tasks', async (req, res) => res.json(await prisma.studyTask.findMany({ where: { userId: req.user.id, day: safeDay(req.query.day) }, orderBy: { createdAt: 'asc' }, include: { subject: true } })));
r.post('/tasks', validate(z.object({ title: z.string().trim().min(1).max(200), day: dayField, subjectId: z.string().optional(), minutes: z.number().int().min(0).max(600).default(0) })), async (req, res) => {
  const { day, ...rest } = req.body;
  res.status(201).json(await prisma.studyTask.create({ data: { ...rest, userId: req.user.id, day: safeDay(day) }, include: { subject: true } }));
});
r.patch('/tasks/:id', validate(z.object({ done: z.boolean().optional(), title: z.string().trim().min(1).max(200).optional() })), async (req, res) => {
  const u = await prisma.studyTask.updateMany({ where: { id: req.params.id, userId: req.user.id }, data: req.body });
  if (!u.count) throw notFound('Task not found'); res.json({ ok: true });
});
r.delete('/tasks/:id', async (req, res) => { await prisma.studyTask.deleteMany({ where: { id: req.params.id, userId: req.user.id } }); res.json({ ok: true }); });

// ---- summary: everything the tracker page needs ----
r.get('/summary', async (req, res) => {
  const uid = req.user.id; const today = safeDay(req.query.day);
  const from = shiftDay(today, -364);
  const [map, goal, totals, tasksToday, byBook, finished, loansReturned, subjectBreakdown] = await Promise.all([
    activityByDay(uid, from),
    prisma.dailyStudyGoal.findUnique({ where: { userId_day: { userId: uid, day: today } } }),
    prisma.studySession.aggregate({ where: { userId: uid, kind: 'FOCUS', completed: true }, _sum: { minutes: true }, _count: true }),
    prisma.studyTask.findMany({ where: { userId: uid, day: today }, select: { done: true } }),
    prisma.dailyStudyGoal.aggregate({ where: { userId: uid }, _sum: { pagesRead: true } }),
    prisma.readingProgress.count({ where: { userId: uid, finished: true } }),
    prisma.borrowTransaction.count({ where: { userId: uid, status: 'RETURNED' } }),
    prisma.studySession.groupBy({ by: ['subjectId'], where: { userId: uid, kind: 'FOCUS', completed: true }, _sum: { minutes: true } }),
  ]);
  const goalMinutes = goal?.goalMinutes ?? 120; const readingGoal = goal?.readingGoalPages ?? 20;
  const t = map[today] || { minutes: 0, sessions: 0, pages: 0, tasks: 0 };
  const progress = Math.min(100, Math.round((t.minutes / goalMinutes) * 100));
  const weekly = Array.from({ length: 7 }, (_, i) => { const d = shiftDay(today, i - 6); return { day: d, minutes: map[d]?.minutes || 0, pages: map[d]?.pages || 0 }; });
  const subjects = await prisma.studySubject.findMany({ where: { userId: uid } });
  res.json({
    today: { day: today, minutes: t.minutes, goalMinutes, progress, sessions: t.sessions, pagesRead: t.pages, readingGoalPages: readingGoal, readingProgress: Math.min(100, Math.round((t.pages / readingGoal) * 100)), tasksDone: tasksToday.filter((x) => x.done).length, tasksTotal: tasksToday.length },
    totals: { hours: Math.round(((totals._sum.minutes || 0) / 60) * 10) / 10, booksRead: Math.max(finished, loansReturned), pages: byBook._sum.pagesRead || 0, sessions: totals._count, streak: streakFrom(map, today) },
    weekly, heatmap: Object.values(map).map((m) => ({ day: m.day, minutes: m.minutes, pages: m.pages, tasks: m.tasks })),
    subjects: subjectBreakdown.map((s) => ({ subjectId: s.subjectId, name: subjects.find((x) => x.id === s.subjectId)?.name || 'Unassigned', color: subjects.find((x) => x.id === s.subjectId)?.color || '#94a3b8', minutes: s._sum.minutes || 0 })),
  });
});

export default r;
