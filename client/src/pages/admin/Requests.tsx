import { ReactNode, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, X } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { useFetch } from '../../lib/hooks';
import { Badge, EmptyState, Field, Modal, PageHeader, Spinner, CardSkeletons } from '../../components/ui';
import { cx, fmtDate } from '../../lib/utils';

type Tab = 'donations' | 'borrow' | 'loans' | 'exchanges';
interface Prompt { title: string; label: string; required: boolean; confirm: string; run: (note: string) => Promise<any>; days?: boolean }

export default function Requests() {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') as Tab) || 'donations';
  const [status, setStatus] = useState('');
  const [prompt, setPrompt] = useState<Prompt | null>(null); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const path = { donations: '/admin/donations', borrow: '/admin/borrow-requests', loans: '/admin/loans', exchanges: '/admin/exchanges' }[tab];
  const defaultStatus = { donations: 'PENDING', borrow: 'PENDING', loans: 'open', exchanges: '' }[tab];
  const { data, loading, reload } = useFetch<any[]>(path, { status: status || defaultStatus }, [tab]);
  const categories = useFetch<any[]>('/books/categories').data;

  const act = async (fn: () => Promise<any>, ok: string) => { setBusy(true); try { await fn(); toast.success(ok); setPrompt(null); setNote(''); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  const post = (url: string, body: any = {}) => api(url, { method: 'POST', body });
  const ask = (p: Prompt) => { setNote(''); setPrompt(p); };

  const tabs: [Tab, string][] = [['donations', 'Donations'], ['borrow', 'Borrow requests'], ['loans', 'Loans & returns'], ['exchanges', 'Exchanges']];
  const statuses = { donations: ['PENDING', 'APPROVED', 'RECEIVED', 'REJECTED'], borrow: ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'], loans: ['open', 'RETURN_REQUESTED', 'OVERDUE', 'RETURNED'], exchanges: ['PENDING', 'ACCEPTED', 'COMPLETED', 'REJECTED'] }[tab];

  const Actions = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap justify-end gap-1.5">{children}</div>;
  const Approve = ({ onClick, label = 'Approve' }: { onClick: () => void; label?: string }) => <button className="btn-primary btn-sm" onClick={onClick}><Check className="h-3.5 w-3.5" />{label}</button>;
  const Reject = ({ onClick }: { onClick: () => void }) => <button className="btn-secondary btn-sm !text-rose-600" onClick={onClick}><X className="h-3.5 w-3.5" />Reject</button>;

  return (
    <div>
      <PageHeader title="Requests & monitoring" subtitle="Review donations, decide borrow requests, confirm returns and monitor exchanges." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-white p-1 shadow-soft dark:bg-navy-900">{tabs.map(([k, l]) => <button key={k} onClick={() => { setSp({ tab: k }); setStatus(''); }} className={cx('rounded-lg px-4 py-2 text-sm font-semibold transition', tab === k ? 'bg-royal-500 text-white' : 'text-slate-500')}>{l}</button>)}</div>
        <select className="input !w-auto" value={status || defaultStatus} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">{tab === 'exchanges' && <option value="">All</option>}{statuses.map((s) => <option key={s} value={s}>{s === 'open' ? 'Open loans' : s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</option>)}</select>
      </div>
      {loading ? <CardSkeletons n={3} h="h-16" /> : !data?.length ? <EmptyState title="Nothing here" text="No records match this filter." /> : <div className="table-wrap card"><table>
        {tab === 'donations' && <><thead><tr><th>Book</th><th>Donor</th><th>Condition</th><th>Status</th><th>Submitted</th><th /></tr></thead><tbody>{data.map((d) => <tr key={d.id}>
          <td><div className="font-semibold">{d.title}</div><div className="text-xs text-slate-500">{d.author}</div></td><td>{d.donor.name}<div className="text-xs text-slate-500">{d.donor.email}</div></td><td>{d.condition}</td><td><Badge status={d.status} /></td><td>{fmtDate(d.createdAt)}</td>
          <td><Actions>{d.status === 'PENDING' && <><Approve onClick={() => ask({ title: `Approve “${d.title}”`, label: 'Note to donor (optional)', required: false, confirm: 'Approve', run: (n) => post(`/admin/donations/${d.id}/approve`, { adminNote: n || undefined, categoryId: d.categoryId || categories?.[0]?.id }) })} /><Reject onClick={() => ask({ title: `Reject “${d.title}”`, label: 'Reason (shown to the donor)', required: true, confirm: 'Reject', run: (n) => post(`/admin/donations/${d.id}/reject`, { adminNote: n }) })} /></>}
            {d.status === 'APPROVED' && <Approve label="Mark received" onClick={() => act(() => post(`/admin/donations/${d.id}/receive`), 'Added to inventory')} />}</Actions></td></tr>)}</tbody></>}
        {tab === 'borrow' && <><thead><tr><th>Book</th><th>Member</th><th>Requested</th><th>Copies free</th><th>Status</th><th /></tr></thead><tbody>{data.map((r) => <tr key={r.id}>
          <td className="font-semibold">{r.book.title}</td><td>{r.user.name}<div className="text-xs text-slate-500">{r.user.email}</div></td><td>{fmtDate(r.createdAt)}<div className="text-xs text-slate-500">{r.days} days requested</div></td><td>{r.book.availableCopies}</td><td><Badge status={r.status} /></td>
          <td><Actions>{r.status === 'PENDING' && <><Approve onClick={() => ask({ title: `Approve loan of “${r.book.title}”`, label: 'Loan period (days)', required: false, days: true, confirm: 'Approve', run: (n) => post(`/admin/borrow-requests/${r.id}/approve`, { days: Number(n) || r.days }) })} /><Reject onClick={() => ask({ title: 'Reject borrow request', label: 'Reason (shown to the member)', required: true, confirm: 'Reject', run: (n) => post(`/admin/borrow-requests/${r.id}/reject`, { adminNote: n }) })} /></>}</Actions></td></tr>)}</tbody></>}
        {tab === 'loans' && <><thead><tr><th>Book</th><th>Member</th><th>Borrowed</th><th>Due</th><th>Status</th><th /></tr></thead><tbody>{data.map((l) => { const late = l.status === 'OVERDUE' || (['ACTIVE', 'RETURN_REQUESTED'].includes(l.status) && new Date(l.dueDate) < new Date()); return <tr key={l.id}>
          <td className="font-semibold">{l.book.title}</td><td>{l.user.name}<div className="text-xs text-slate-500">{l.user.email}</div></td><td>{fmtDate(l.borrowedAt)}</td><td className={late ? 'font-semibold text-rose-600' : ''}>{fmtDate(l.dueDate)}</td><td><Badge status={late && l.status !== 'RETURNED' ? 'OVERDUE' : l.status} /></td>
          <td><Actions>{l.status !== 'RETURNED' && <Approve label="Confirm return" onClick={() => ask({ title: `Confirm return of “${l.book.title}”`, label: 'Condition note (optional)', required: false, confirm: 'Confirm return', run: (n) => post(`/admin/loans/${l.id}/confirm-return`, { conditionNote: n || undefined }) })} />}</Actions></td></tr>; })}</tbody></>}
        {tab === 'exchanges' && <><thead><tr><th>Item</th><th>Requester</th><th>Type</th><th>Status</th><th>Date</th><th /></tr></thead><tbody>{data.map((x) => <tr key={x.id}>
          <td><div className="font-semibold">{x.listing?.title || x.book?.title}</div><div className="text-xs text-slate-500">Offers: {x.offeredTitle || '—'}</div></td><td>{x.requester.name}{x.listing?.owner && <div className="text-xs text-slate-500">Owner: {x.listing.owner.name}</div>}</td>
          <td><Badge status={x.type === 'LIBRARY_MANAGED' ? 'RECEIVED' : 'ACTIVE'}>{x.type === 'LIBRARY_MANAGED' ? 'Library-managed' : 'Peer-to-peer'}</Badge></td><td><Badge status={x.status} /></td><td>{fmtDate(x.createdAt)}</td>
          <td><Actions>{x.type === 'LIBRARY_MANAGED' && x.status === 'PENDING' && <><Approve onClick={() => ask({ title: 'Approve library exchange', label: 'Note (optional)', required: false, confirm: 'Approve', run: (n) => post(`/admin/exchanges/${x.id}/approve`, { adminNote: n || undefined }) })} /><Reject onClick={() => ask({ title: 'Reject library exchange', label: 'Reason', required: true, confirm: 'Reject', run: (n) => post(`/admin/exchanges/${x.id}/reject`, { adminNote: n }) })} /></>}
            {x.type === 'LIBRARY_MANAGED' && x.status === 'ACCEPTED' && <Approve label="Mark completed" onClick={() => act(() => post(`/admin/exchanges/${x.id}/complete`), 'Exchange completed')} />}
            {x.type !== 'LIBRARY_MANAGED' && <span className="text-xs text-slate-400">Monitor only</span>}</Actions></td></tr>)}</tbody></>}
      </table></div>}

      <Modal open={!!prompt} onClose={() => setPrompt(null)} title={prompt?.title || ''}>
        <Field label={prompt?.label || ''}>{prompt?.days ? <input type="number" className="input" min={1} max={60} placeholder="14" value={note} onChange={(e) => setNote(e.target.value)} /> : <textarea className="input min-h-24" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />}</Field>
        <div className="mt-5 flex justify-end gap-2"><button className="btn-secondary" onClick={() => setPrompt(null)}>Cancel</button>
          <button className={prompt?.confirm === 'Reject' ? 'btn-danger' : 'btn-primary'} disabled={busy || (prompt?.required && note.trim().length < 3)} onClick={() => prompt && act(() => prompt.run(note.trim()), `${prompt.confirm} done`)}>{busy && <Spinner />}{prompt?.confirm}</button></div>
      </Modal>
    </div>
  );
}
