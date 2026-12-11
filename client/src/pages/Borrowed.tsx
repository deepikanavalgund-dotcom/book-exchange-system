import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BookMarked, Undo2 } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { Badge, ConfirmDialog, EmptyState, PageHeader, CardSkeletons } from '../components/ui';
import { BookCover } from '../components/BookCard';
import { cx, daysUntil, fmtDate } from '../lib/utils';

export default function Borrowed() {
  const { data, loading, reload } = useFetch<{ requests: any[]; loans: any[] }>('/borrow/mine');
  const [tab, setTab] = useState<'current' | 'requests' | 'history'>('current');
  const [ret, setRet] = useState<any>(null); const [cancel, setCancel] = useState<any>(null); const [busy, setBusy] = useState(false);
  const open = ['ACTIVE', 'OVERDUE', 'RETURN_REQUESTED'];
  const current = data?.loans.filter((l) => open.includes(l.status)) || []; const history = data?.loans.filter((l) => !open.includes(l.status)) || []; const reqs = data?.requests.filter((r) => r.status !== 'APPROVED') || [];
  const run = async (fn: () => Promise<any>, ok: string, done: () => void) => { setBusy(true); try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); done(); } };
  const tabs = [['current', `Current (${current.length})`], ['requests', `Requests (${reqs.length})`], ['history', `History (${history.length})`]] as const;
  return (
    <div>
      <PageHeader title="Borrowed Books" subtitle="Track your loans, due dates, requests and history." />
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-soft dark:bg-navy-900">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('rounded-lg px-4 py-2 text-sm font-semibold transition', tab === k ? 'bg-royal-500 text-white' : 'text-slate-500')}>{l}</button>)}</div>
      {loading ? <div className="space-y-3"><CardSkeletons n={3} h="h-28" /></div> : <>
        {tab === 'current' && (current.length ? <div className="grid gap-4 md:grid-cols-2">{current.map((l) => { const n = daysUntil(l.dueDate); const late = l.status === 'OVERDUE' || n < 0; return (
          <div key={l.id} className={cx('card flex gap-4 p-4', late && '!border-rose-300')}><div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg"><BookCover book={l.book} /></div>
            <div className="min-w-0 flex-1"><Link to={`/library/${l.bookId}`} className="line-clamp-1 font-bold hover:text-royal-600">{l.book.title}</Link><p className="text-xs text-slate-500">{l.book.author}</p>
              <div className="mt-2 space-y-0.5 text-xs text-slate-500"><div>Borrowed: {fmtDate(l.borrowedAt)}</div><div>Expected return: <b className={late ? 'text-rose-600' : ''}>{fmtDate(l.dueDate)}</b></div></div>
              <div className="mt-3 flex items-center gap-2">{l.status === 'RETURN_REQUESTED' ? <Badge status="RETURN_REQUESTED" /> : <><Badge status={late ? 'OVERDUE' : n <= 3 ? 'PENDING' : 'ACTIVE'}>{late ? `${Math.abs(n)}d overdue` : `${n}d left`}</Badge><button className="btn-secondary btn-sm" onClick={() => setRet(l)}><Undo2 className="h-3.5 w-3.5" />Return</button></>}</div></div></div>); })}</div>
          : <EmptyState icon={<BookMarked className="h-7 w-7" />} title="Nothing borrowed right now" action={<Link to="/library" className="btn-primary">Browse the library</Link>} />)}
        {tab === 'requests' && (reqs.length ? <div className="table-wrap card"><table><thead><tr><th>Book</th><th>Requested</th><th>Status</th><th>Note</th><th /></tr></thead><tbody>{reqs.map((r) => <tr key={r.id}><td className="font-semibold">{r.book.title}</td><td>{fmtDate(r.createdAt)}</td><td><Badge status={r.status} /></td><td className="text-xs text-slate-500">{r.adminNote || '—'}</td><td>{r.status === 'PENDING' && <button className="btn-ghost btn-sm text-rose-600" onClick={() => setCancel(r)}>Cancel</button>}</td></tr>)}</tbody></table></div> : <EmptyState title="No requests" text="Borrow requests you make will show up here." />)}
        {tab === 'history' && (history.length ? <div className="table-wrap card"><table><thead><tr><th>Book</th><th>Borrowed</th><th>Due</th><th>Returned</th><th>Status</th></tr></thead><tbody>{history.map((l) => <tr key={l.id}><td className="font-semibold">{l.book.title}</td><td>{fmtDate(l.borrowedAt)}</td><td>{fmtDate(l.dueDate)}</td><td>{fmtDate(l.returnedAt)}</td><td><Badge status={l.status} /></td></tr>)}</tbody></table></div> : <EmptyState title="No history yet" text="Returned books will be listed here." />)}
      </>}
      <ConfirmDialog open={!!ret} title="Request return" message={`Tell the library you want to return “${ret?.book.title}”. A librarian will confirm when it is received.`} confirmLabel="Request return" busy={busy} onCancel={() => setRet(null)} onConfirm={() => run(() => api(`/borrow/${ret.id}/return-request`, { method: 'POST' }), 'Return requested', () => setRet(null))} />
      <ConfirmDialog open={!!cancel} danger title="Cancel request?" message={`Cancel your request for “${cancel?.book.title}”?`} confirmLabel="Cancel request" busy={busy} onCancel={() => setCancel(null)} onConfirm={() => run(() => api(`/borrow/request/${cancel.id}`, { method: 'DELETE' }), 'Request cancelled', () => setCancel(null))} />
    </div>
  );
}
