import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, CheckCircle2, Clock, Flame, Plus, Timer, Trash2, Library } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { Field, PageHeader, ProgressBar, StatCard, CardSkeletons } from '../components/ui';
import { Heatmap, MonthCalendar } from '../components/Heatmap';
import { cx, localDay } from '../lib/utils';

const COLORS = ['#7c55f5', '#14b8a6', '#f59e0b', '#ef4444', '#0ea5e9', '#ec4899'];

export default function Tracker() {
  const day = localDay();
  const sum = useFetch<any>('/study/summary', { day });
  const goal = useFetch<any>('/study/goal', { day });
  const tasks = useFetch<any[]>('/study/tasks', { day });
  const subjects = useFetch<any[]>('/study/subjects');
  const [subj, setSubj] = useState(''); const [task, setTask] = useState(''); const [taskSubject, setTaskSubject] = useState('');
  const [pages, setPages] = useState(''); const [log, setLog] = useState({ minutes: '', subjectId: '' });
  const [goalEdit, setGoalEdit] = useState<{ goalMinutes: string; readingGoalPages: string } | null>(null);

  const reloadAll = () => { sum.reload(); goal.reload(); tasks.reload(); subjects.reload(); };
  const run = async (fn: () => Promise<any>, ok?: string) => { try { await fn(); ok && toast.success(ok); reloadAll(); } catch (e) { toast.error(errMsg(e)); } };

  const t = sum.data?.today; const tot = sum.data?.totals;
  const taskPct = t && t.tasksTotal ? Math.round((t.tasksDone / t.tasksTotal) * 100) : 0;
  const overall = t ? Math.round((t.progress + t.readingProgress) / 2) : 0;

  const addSubject = (e: FormEvent) => { e.preventDefault(); if (!subj.trim()) return; run(() => api('/study/subjects', { method: 'POST', body: { name: subj.trim(), color: COLORS[(subjects.data?.length || 0) % COLORS.length] } }), 'Subject added').then(() => setSubj('')); };
  const addTask = (e: FormEvent) => { e.preventDefault(); if (!task.trim()) return; run(() => api('/study/tasks', { method: 'POST', body: { title: task.trim(), day, subjectId: taskSubject || undefined } })).then(() => setTask('')); };
  const logPages = (e: FormEvent) => { e.preventDefault(); const n = parseInt(pages); if (!n || n < 1) return toast.error('Enter the number of pages'); run(() => api('/study/pages', { method: 'POST', body: { pages: n, day } }), `${n} pages logged`).then(() => setPages('')); };
  const logTime = (e: FormEvent) => { e.preventDefault(); const m = parseInt(log.minutes); if (!m || m < 1 || m > 180) return toast.error('Enter 1–180 minutes'); run(() => api('/study/sessions', { method: 'POST', body: { kind: 'FOCUS', minutes: m, completed: true, subjectId: log.subjectId || undefined, day } }), 'Study time logged').then(() => setLog({ ...log, minutes: '' })); };
  const saveGoal = (e: FormEvent) => { e.preventDefault(); if (!goalEdit) return; run(() => api('/study/goal', { method: 'PUT', body: { day, goalMinutes: Number(goalEdit.goalMinutes), readingGoalPages: Number(goalEdit.readingGoalPages) } }), 'Goals updated').then(() => setGoalEdit(null)); };

  if (sum.loading && !sum.data) return <div className="grid gap-4 md:grid-cols-3"><CardSkeletons n={6} h="h-36" /></div>;
  return (
    <div>
      <PageHeader title="Daily Study Tracker" subtitle="Set goals, log your work and watch your consistency grow. Everything is saved to your account." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total study hours" value={tot?.hours ?? 0} icon={<Clock className="h-5 w-5" />} />
        <StatCard tone="turq" label="Books read" value={tot?.booksRead ?? 0} icon={<Library className="h-5 w-5" />} />
        <StatCard tone="amber" label="Pages completed" value={tot?.pages ?? 0} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard label="Focus sessions" value={tot?.sessions ?? 0} icon={<Timer className="h-5 w-5" />} />
        <StatCard tone="rose" label="Current streak" value={`${tot?.streak ?? 0} 🔥`} icon={<Flame className="h-5 w-5" />} hint="days in a row" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-1">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-bold">Today</h3><button className="btn-ghost btn-sm" onClick={() => setGoalEdit({ goalMinutes: String(t?.goalMinutes ?? 120), readingGoalPages: String(t?.readingGoalPages ?? 20) })}>Edit goals</button></div>
          <div className="mb-5 flex items-center gap-4"><div className="relative grid h-24 w-24 place-items-center"><svg viewBox="0 0 36 36" className="-rotate-90"><circle cx="18" cy="18" r="15.9" className="fill-none stroke-slate-100 dark:stroke-white/10" strokeWidth="3" /><circle cx="18" cy="18" r="15.9" className="fill-none stroke-royal-500" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${overall} 100`} /></svg><span className="absolute text-xl font-extrabold">{overall}%</span></div><div className="text-sm text-slate-500">Daily progress across your study and reading goals.</div></div>
          <div className="space-y-4">
            <div><div className="mb-1 flex justify-between text-xs"><span>Study time</span><b>{t?.minutes}/{t?.goalMinutes} min</b></div><ProgressBar value={t?.progress || 0} /></div>
            <div><div className="mb-1 flex justify-between text-xs"><span>Reading</span><b>{t?.pagesRead}/{t?.readingGoalPages} pages</b></div><ProgressBar value={t?.readingProgress || 0} tone="turq" /></div>
            <div><div className="mb-1 flex justify-between text-xs"><span>Tasks</span><b>{t?.tasksDone}/{t?.tasksTotal}</b></div><ProgressBar value={taskPct} /></div>
            <div className="text-xs text-slate-500">Focus sessions today: <b>{t?.sessions}</b></div>
          </div>
          {goalEdit && <form onSubmit={saveGoal} className="mt-5 space-y-3 rounded-xl bg-lavender-100/60 p-3 dark:bg-white/5">
            <Field label="Study goal (minutes)"><input type="number" min={5} max={960} className="input" value={goalEdit.goalMinutes} onChange={(e) => setGoalEdit({ ...goalEdit, goalMinutes: e.target.value })} /></Field>
            <Field label="Reading goal (pages)"><input type="number" min={1} max={1000} className="input" value={goalEdit.readingGoalPages} onChange={(e) => setGoalEdit({ ...goalEdit, readingGoalPages: e.target.value })} /></Field>
            <div className="flex gap-2"><button className="btn-primary btn-sm">Save</button><button type="button" className="btn-ghost btn-sm" onClick={() => setGoalEdit(null)}>Cancel</button></div></form>}
        </div>

        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-3 font-bold">Weekly progress</h3>
          <div className="h-56"><ResponsiveContainer><BarChart data={sum.data?.weekly.map((w: any) => ({ ...w, label: new Date(w.day + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short' }) }))}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,.25)" /><XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} /><YAxis tickLine={false} axisLine={false} fontSize={12} width={32} /><Tooltip cursor={{ fill: 'rgba(124,85,245,.08)' }} contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.15)' }} /><Bar dataKey="minutes" name="Minutes studied" fill="#7c55f5" radius={[6, 6, 0, 0]} /><Bar dataKey="pages" name="Pages read" fill="#14b8a6" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h3 className="mb-3 font-bold">Today's tasks</h3>
          <form onSubmit={addTask} className="mb-4 flex flex-wrap gap-2"><input className="input flex-1 min-w-[10rem]" placeholder="e.g. Finish chapter 4 exercises" value={task} onChange={(e) => setTask(e.target.value)} maxLength={200} /><select className="input !w-40" value={taskSubject} onChange={(e) => setTaskSubject(e.target.value)} aria-label="Task subject"><option value="">No subject</option>{subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select><button className="btn-primary"><Plus className="h-4 w-4" />Add</button></form>
          {tasks.data?.length ? <ul className="space-y-1.5">{tasks.data.map((k) => <li key={k.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-lavender-100/60 dark:hover:bg-white/5">
            <button onClick={() => run(() => api(`/study/tasks/${k.id}`, { method: 'PATCH', body: { done: !k.done } }))} aria-label={k.done ? 'Mark not done' : 'Mark done'}><CheckCircle2 className={cx('h-5 w-5 transition', k.done ? 'fill-turq-400 text-white' : 'text-slate-300')} /></button>
            <span className={cx('flex-1 text-sm', k.done && 'text-slate-400 line-through')}>{k.title}</span>{k.subject && <span className="badge text-white" style={{ background: k.subject.color }}>{k.subject.name}</span>}
            <button className="text-slate-400 hover:text-rose-600" onClick={() => run(() => api(`/study/tasks/${k.id}`, { method: 'DELETE' }))} aria-label="Delete task"><Trash2 className="h-4 w-4" /></button></li>)}</ul>
            : <p className="py-6 text-center text-sm text-slate-500">No tasks for today. Add one above to get started.</p>}
        </div>

        <div className="space-y-6">
          <div className="card p-5"><h3 className="mb-3 font-bold">Log study time</h3>
            <form onSubmit={logTime} className="space-y-3"><div className="grid grid-cols-2 gap-2"><Field label="Minutes"><input type="number" min={1} max={180} className="input" value={log.minutes} onChange={(e) => setLog({ ...log, minutes: e.target.value })} /></Field><Field label="Subject"><select className="input" value={log.subjectId} onChange={(e) => setLog({ ...log, subjectId: e.target.value })}><option value="">None</option>{subjects.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field></div><button className="btn-primary btn-sm w-full">Add time</button></form>
            <form onSubmit={logPages} className="mt-4 flex items-end gap-2"><div className="flex-1"><Field label="Pages read today"><input type="number" min={1} max={500} className="input" value={pages} onChange={(e) => setPages(e.target.value)} /></Field></div><button className="btn-secondary">Log</button></form></div>
          <div className="card p-5"><h3 className="mb-3 font-bold">Subjects</h3>
            <form onSubmit={addSubject} className="mb-3 flex gap-2"><input className="input" placeholder="Add a subject" value={subj} maxLength={40} onChange={(e) => setSubj(e.target.value)} /><button className="btn-primary" aria-label="Add subject"><Plus className="h-4 w-4" /></button></form>
            <div className="space-y-2">{subjects.data?.map((s) => { const m = sum.data?.subjects.find((x: any) => x.subjectId === s.id)?.minutes || 0; return <div key={s.id} className="flex items-center gap-2 text-sm"><span className="h-3 w-3 rounded-full" style={{ background: s.color }} /><span className="flex-1">{s.name}</span><span className="text-xs text-slate-500">{(m / 60).toFixed(1)} h</span><button className="text-slate-400 hover:text-rose-600" onClick={() => run(() => api(`/study/subjects/${s.id}`, { method: 'DELETE' }))} aria-label={`Delete ${s.name}`}><Trash2 className="h-3.5 w-3.5" /></button></div>; })}{!subjects.data?.length && <p className="text-xs text-slate-500">Add subjects like “Algorithms” or “Organic Chemistry” to see where your hours go.</p>}</div></div>
        </div>

        <div className="card p-5 lg:col-span-1"><MonthCalendar data={sum.data?.heatmap || []} today={day} /></div>
        <div className="card p-5 lg:col-span-2"><h3 className="mb-3 font-bold">Activity heatmap · last 12 months</h3><Heatmap data={sum.data?.heatmap || []} today={day} /></div>
      </div>
    </div>
  );
}
