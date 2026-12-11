import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookMarked, Flame, Clock, BookCheck, Gift, Repeat, Bell, CalendarClock, Target } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFetch } from '../lib/hooks';
import { localDay, daysUntil, fmtDate, timeAgo } from '../lib/utils';
import { Avatar, Badge, CardSkeletons, EmptyState, ProgressBar, StatCard } from '../components/ui';
import { Book, BookCard, BookCover } from '../components/BookCard';

export default function Dashboard() {
  const { user } = useAuth();
  const day = localDay();
  const d = useFetch<any>('/dashboard', { day });
  const rec = useFetch<Book[]>('/books/recommended');
  const recent = useFetch<Book[]>('/books/recent');
  const h = new Date().getHours(); const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const x = d.data;
  const axis = { fontSize: 11, fill: '#94a3b8' };
  return (
    <div className="space-y-6">
      <div className="card relative overflow-hidden bg-gradient-to-br from-navy-800 to-royal-700 p-6 text-white sm:p-8">
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-turq-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4"><Avatar name={user!.name} src={user!.avatarUrl} size={56} /><div><p className="text-sm text-slate-300">{greet},</p><h1 className="text-2xl font-extrabold !text-white sm:text-3xl">{user!.name.split(' ')[0]} 👋</h1><p className="text-xs text-slate-300">{user!.institution || user!.email}</p></div></div>
          <div className="flex gap-2"><Link to="/library" className="btn bg-white text-navy-900 hover:bg-lavender-100">Browse books</Link><Link to="/focus" className="btn bg-white/10 text-white hover:bg-white/20">Start focus</Link></div>
        </div>
      </div>

      {d.loading ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><CardSkeletons n={4} h="h-24" /></div> : x && <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Currently borrowed" value={x.stats.borrowing} icon={<BookMarked className="h-5 w-5" />} />
          <StatCard label="Study streak (days)" value={x.stats.streak} icon={<Flame className="h-5 w-5" />} tone="amber" />
          <StatCard label="Focus minutes today" value={x.today.minutes} icon={<Clock className="h-5 w-5" />} tone="turq" />
          <StatCard label="Books finished" value={x.stats.booksRead} icon={<BookCheck className="h-5 w-5" />} tone="rose" />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Reading activity · last 7 days</h2><span className="text-xs text-slate-400">focus minutes</span></div>
            <div className="h-56"><ResponsiveContainer><AreaChart data={x.weekly.map((w: any) => ({ ...w, label: new Date(w.day + 'T00:00').toLocaleDateString(undefined, { weekday: 'short' }) }))}>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c55f5" stopOpacity={.4} /><stop offset="1" stopColor="#7c55f5" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b822" vertical={false} /><XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} width={30} />
              <Tooltip contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 30px rgba(0,0,0,.15)' }} /><Area type="monotone" dataKey="minutes" name="Minutes" stroke="#7c55f5" strokeWidth={2.5} fill="url(#g1)" />
            </AreaChart></ResponsiveContainer></div>
          </div>
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-bold"><Target className="h-4 w-4 text-royal-500" />Daily study progress</h2>
            <div className="mb-1 flex justify-between text-sm"><span>{x.today.minutes} / {x.today.goalMinutes} min</span><b>{x.today.progress}%</b></div><ProgressBar value={x.today.progress} />
            <div className="mt-4 text-sm text-slate-500">Pages read today: <b className="text-navy-900 dark:text-white">{x.today.pagesRead}</b> · Sessions: <b className="text-navy-900 dark:text-white">{x.today.sessions}</b></div>
            <Link to="/tracker" className="btn-secondary btn-sm mt-4 w-full">Open study tracker</Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <h2 className="mb-4 font-bold">Monthly progress</h2>
            {x.monthly.length ? <div className="h-48"><ResponsiveContainer><BarChart data={x.monthly}><CartesianGrid strokeDasharray="3 3" stroke="#94a3b822" vertical={false} /><XAxis dataKey="month" tick={axis} axisLine={false} tickLine={false} /><YAxis tick={axis} axisLine={false} tickLine={false} width={30} /><Tooltip contentStyle={{ borderRadius: 12, border: 'none' }} /><Bar dataKey="hours" name="Focus hours" fill="#7c55f5" radius={[6, 6, 0, 0]} /><Bar dataKey="pages" name="Pages read" fill="#2dd4bf" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyState title="No activity yet" text="Complete a focus session to see your monthly progress." />}
          </div>
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><Bell className="h-4 w-4 text-royal-500" />Notifications {x.unread > 0 && <span className="badge bg-rose-500 text-white">{x.unread}</span>}</h2><Link to="/notifications" className="text-xs font-semibold text-royal-600">All</Link></div>
            {x.notifications.length ? <ul className="space-y-3">{x.notifications.map((n: any) => <li key={n.id} className="text-sm"><div className="font-semibold">{n.title}</div><div className="line-clamp-2 text-xs text-slate-500">{n.message}</div><div className="text-[11px] text-slate-400">{timeAgo(n.createdAt)}</div></li>)}</ul> : <p className="text-sm text-slate-400">You're all caught up.</p>}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="card p-5 lg:col-span-2">
            <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-bold"><CalendarClock className="h-4 w-4 text-royal-500" />Currently borrowed & upcoming returns</h2><Link to="/borrowed" className="text-xs font-semibold text-royal-600">Manage</Link></div>
            {x.loans.length ? <ul className="divide-y divide-slate-100 dark:divide-white/5">{x.loans.map((l: any) => { const n = daysUntil(l.dueDate); return <li key={l.id} className="flex items-center gap-3 py-3"><div className="h-14 w-10 shrink-0 overflow-hidden rounded-md"><BookCover book={l.book} /></div><div className="min-w-0 flex-1"><Link to={`/library/${l.bookId}`} className="line-clamp-1 text-sm font-semibold hover:text-royal-600">{l.book.title}</Link><div className="text-xs text-slate-500">Due {fmtDate(l.dueDate)}</div></div><Badge status={l.status === 'OVERDUE' || n < 0 ? 'OVERDUE' : n <= 3 ? 'PENDING' : 'ACTIVE'}>{n < 0 ? `${-n}d overdue` : n === 0 ? 'Due today' : `${n}d left`}</Badge></li>; })}</ul> : <EmptyState title="No books borrowed" text="Find something to read in the library." action={<Link to="/library" className="btn-primary btn-sm">Browse</Link>} />}
          </div>
          <div className="space-y-6">
            <div className="card p-5"><h2 className="mb-3 flex items-center gap-2 font-bold"><Gift className="h-4 w-4 text-royal-500" />Pending donations</h2>{x.donations.length ? x.donations.map((dn: any) => <div key={dn.id} className="flex items-center justify-between py-1.5 text-sm"><span className="line-clamp-1">{dn.title}</span><Badge status={dn.status} /></div>) : <p className="text-sm text-slate-400">None pending. <Link to="/donate" className="font-semibold text-royal-600">Donate a book</Link></p>}</div>
            <div className="card p-5"><h2 className="mb-3 flex items-center gap-2 font-bold"><Repeat className="h-4 w-4 text-royal-500" />Exchange requests</h2>
              {x.exchanges.incoming.length + x.exchanges.outgoing.length ? <>{x.exchanges.incoming.map((e: any) => <div key={e.id} className="py-1.5 text-sm"><b>{e.requester.name}</b> wants “{e.listing?.title}” <Badge status="PENDING" /></div>)}{x.exchanges.outgoing.map((e: any) => <div key={e.id} className="flex items-center justify-between py-1.5 text-sm"><span className="line-clamp-1">You → {e.listing?.title || e.book?.title}</span><Badge status={e.status} /></div>)}</> : <p className="text-sm text-slate-400">No open exchanges. <Link to="/exchange" className="font-semibold text-royal-600">Browse swaps</Link></p>}</div>
          </div>
        </div>
      </>}

      <section><h2 className="mb-3 text-lg font-bold">Recommended for you</h2><div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">{rec.loading ? <CardSkeletons n={6} h="h-64" /> : rec.data?.slice(0, 6).map((b, i) => <BookCard key={b.id} book={b} index={i} />)}</div></section>
      {recent.data && recent.data.length > 0 && <section><h2 className="mb-3 text-lg font-bold">Recently viewed</h2><div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">{recent.data.slice(0, 6).map((b, i) => <BookCard key={b.id} book={b} index={i} />)}</div></section>}
    </div>
  );
}
