import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { useFetch } from '../../lib/hooks';
import { CardSkeletons, PageHeader, StatCard } from '../../components/ui';
import { BookOpen, Clock, Repeat, Users } from 'lucide-react';

const PAL = ['#7c55f5', '#14b8a6', '#f59e0b', '#ef4444', '#0ea5e9', '#ec4899', '#64748b'];
const tip = { contentStyle: { borderRadius: 12, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,.15)' } };
const grid = <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,.25)" />;

/** Merge several {month,count} series into one table keyed by month. */
function merge(series: Record<string, { month: string; count: number }[]>) {
  const m: Record<string, any> = {};
  Object.entries(series).forEach(([k, rows]) => rows.forEach((r) => { (m[r.month] ||= { month: r.month })[k] = r.count; }));
  return Object.values(m).sort((a: any, b: any) => a.month.localeCompare(b.month));
}
const Chart = ({ title, children, h = 'h-64' }: { title: string; children: any; h?: string }) => <div className="card p-5"><h3 className="mb-3 font-bold">{title}</h3><div className={h}><ResponsiveContainer>{children}</ResponsiveContainer></div></div>;

export default function Analytics() {
  const { data: a, loading } = useFetch<any>('/admin/analytics');
  if (loading || !a) return <div className="grid gap-4 md:grid-cols-2"><CardSkeletons n={4} h="h-72" /></div>;
  const e = a.engagement;
  return (
    <div>
      <PageHeader title="Analytics" subtitle="Community activity over the last 12 months." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active studiers (30d)" value={e.activeStudyUsers30d} icon={<Users className="h-5 w-5" />} />
        <StatCard tone="turq" label="Focus hours (30d)" value={e.focusHours30d} icon={<Clock className="h-5 w-5" />} hint={`${e.focusSessions30d} sessions`} />
        <StatCard tone="amber" label="E-book readers (30d)" value={e.ebookReaders30d} icon={<BookOpen className="h-5 w-5" />} />
        <StatCard label="Exchanges completed" value={e.completedExchanges} icon={<Repeat className="h-5 w-5" />} hint={`${e.exchangeListings} listings`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart title="Monthly user registrations"><LineChart data={a.registrations}>{grid}<XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} fontSize={11} width={28} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Line type="monotone" dataKey="count" name="New users" stroke="#7c55f5" strokeWidth={3} dot={{ r: 3 }} /></LineChart></Chart>
        <Chart title="Borrowing & donations per month"><BarChart data={merge({ borrowed: a.borrowing, donated: a.donationMonthly })}>{grid}<XAxis dataKey="month" fontSize={11} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} fontSize={11} width={28} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Legend /><Bar dataKey="borrowed" name="Loans" fill="#7c55f5" radius={[6, 6, 0, 0]} /><Bar dataKey="donated" name="Donations" fill="#14b8a6" radius={[6, 6, 0, 0]} /></BarChart></Chart>
        <Chart title="Most borrowed books" h="h-72"><BarChart data={a.topBooks} layout="vertical" margin={{ left: 20 }}>{grid}<XAxis type="number" allowDecimals={false} fontSize={11} /><YAxis type="category" dataKey="title" width={140} fontSize={11} tickFormatter={(v: string) => (v.length > 20 ? v.slice(0, 19) + '…' : v)} /><Tooltip {...tip} /><Bar dataKey="borrowCount" name="Times borrowed" fill="#7c55f5" radius={[0, 6, 6, 0]} /></BarChart></Chart>
        <Chart title="Most popular categories" h="h-72"><PieChart><Pie data={a.popularCategories.filter((c: any) => c.borrows > 0)} dataKey="borrows" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>{a.popularCategories.map((_: any, i: number) => <Cell key={i} fill={PAL[i % PAL.length]} />)}</Pie><Tooltip {...tip} /><Legend /></PieChart></Chart>
        <Chart title="Donation statistics"><BarChart data={a.donationStatus}>{grid}<XAxis dataKey="status" fontSize={11} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} fontSize={11} width={28} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Bar dataKey="count" name="Donations" radius={[6, 6, 0, 0]}>{a.donationStatus.map((_: any, i: number) => <Cell key={i} fill={PAL[i % PAL.length]} />)}</Bar></BarChart></Chart>
        <Chart title="Borrowing statistics"><BarChart data={a.borrowStatus}>{grid}<XAxis dataKey="status" fontSize={11} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} fontSize={11} width={28} tickLine={false} axisLine={false} /><Tooltip {...tip} /><Bar dataKey="count" name="Loans" radius={[6, 6, 0, 0]}>{a.borrowStatus.map((_: any, i: number) => <Cell key={i} fill={PAL[i % PAL.length]} />)}</Bar></BarChart></Chart>
      </div>
    </div>
  );
}
