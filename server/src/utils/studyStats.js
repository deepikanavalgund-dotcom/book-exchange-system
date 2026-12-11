import { prisma } from '../db.js';

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isoDay = (d) => d.toISOString().slice(0, 10);
export function shiftDay(day, n) { const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return isoDay(d); }
export function safeDay(v) {
  const today = isoDay(new Date());
  if (typeof v !== 'string' || !DAY_RE.test(v) || isNaN(Date.parse(v))) return today;
  // allow client time-zone skew of +/- 2 days
  return Math.abs(Date.parse(v) - Date.parse(today)) <= 2 * 86400000 ? v : today;
}

export async function activityByDay(userId, fromDay) {
  const [sessions, goals, tasks] = await Promise.all([
    prisma.studySession.groupBy({ by: ['day'], where: { userId, kind: 'FOCUS', completed: true, day: { gte: fromDay } }, _sum: { minutes: true }, _count: true }),
    prisma.dailyStudyGoal.findMany({ where: { userId, day: { gte: fromDay } } }),
    prisma.studyTask.groupBy({ by: ['day'], where: { userId, done: true, day: { gte: fromDay } }, _count: true }),
  ]);
  const map = {};
  const get = (d) => (map[d] ||= { day: d, minutes: 0, sessions: 0, pages: 0, tasks: 0 });
  sessions.forEach((s) => { const m = get(s.day); m.minutes = s._sum.minutes || 0; m.sessions = s._count; });
  goals.forEach((g) => { get(g.day).pages = g.pagesRead; });
  tasks.forEach((t) => { get(t.day).tasks = t._count; });
  return map;
}

export function streakFrom(map, today) {
  const active = (d) => { const m = map[d]; return !!m && (m.minutes > 0 || m.pages > 0 || m.tasks > 0); };
  let day = active(today) ? today : shiftDay(today, -1); // today not over yet: streak survives until midnight
  let n = 0;
  while (active(day) && n < 3660) { n++; day = shiftDay(day, -1); }
  return n;
}
