import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRightLeft, BookCheck, BookCopy, BookMarked, Gift, Inbox, Library, Users } from 'lucide-react';
import { useFetch } from '../../lib/hooks';
import { CardSkeletons, PageHeader, StatCard } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

export default function Overview() {
  const { user } = useAuth();
  const { data: s, loading } = useFetch<any>('/admin/stats');
  const queue = s ? [
    { to: '/admin/requests?tab=donations', n: s.pendingDonations, label: 'donation(s) awaiting review', icon: <Gift className="h-4 w-4" /> },
    { to: '/admin/requests?tab=borrow', n: s.pendingBorrow, label: 'borrow request(s) to decide', icon: <BookMarked className="h-4 w-4" /> },
    { to: '/admin/requests?tab=loans', n: s.pendingReturns, label: 'return(s) to confirm', icon: <BookCheck className="h-4 w-4" /> },
    { to: '/admin/requests?tab=loans', n: s.overdue, label: 'overdue loan(s)', icon: <AlertTriangle className="h-4 w-4" /> },
  ] : [];
  return (
    <div>
      <PageHeader title={`Welcome back, ${user?.name.split(' ')[0]}`} subtitle="Here is what is happening in the library today." />
      {loading || !s ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><CardSkeletons n={8} h="h-24" /></div> : <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered users" value={s.users} icon={<Users className="h-5 w-5" />} />
          <StatCard tone="turq" label="Total books (titles)" value={s.books} icon={<Library className="h-5 w-5" />} hint={`${s.totalCopies} physical copies`} />
          <StatCard tone="turq" label="Available copies" value={s.availableCopies} icon={<BookCopy className="h-5 w-5" />} />
          <StatCard label="Borrowed now" value={s.borrowed} icon={<BookMarked className="h-5 w-5" />} />
          <StatCard tone="amber" label="Pending donations" value={s.pendingDonations} icon={<Gift className="h-5 w-5" />} />
          <StatCard tone="amber" label="Pending borrow requests" value={s.pendingBorrow} icon={<Inbox className="h-5 w-5" />} />
          <StatCard label="Active exchanges" value={s.activeExchanges} icon={<ArrowRightLeft className="h-5 w-5" />} />
          <StatCard tone="rose" label="Overdue books" value={s.overdue} icon={<AlertTriangle className="h-5 w-5" />} />
        </div>
        <div className="card mt-6 p-5"><h3 className="mb-3 font-bold">Needs your attention</h3>
          <ul className="divide-y divide-slate-100 dark:divide-white/5">{queue.map((q) => <li key={q.label}><Link to={q.to} className="flex items-center gap-3 py-3 text-sm transition hover:text-royal-600"><span className="grid h-8 w-8 place-items-center rounded-lg bg-royal-50 text-royal-600 dark:bg-royal-500/15">{q.icon}</span><span className="flex-1"><b className="text-base">{q.n}</b> {q.label}</span><span className="text-xs text-slate-400">Open →</span></Link></li>)}</ul>
        </div>
      </>}
    </div>
  );
}
