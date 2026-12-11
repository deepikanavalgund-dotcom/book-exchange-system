import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Repeat, Search, ImagePlus, Trash2 } from 'lucide-react';
import { api, assetUrl, errMsg } from '../lib/api';
import { useDebounced, useFetch } from '../lib/hooks';
import { Avatar, Badge, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Pagination, CardSkeletons, Spinner } from '../components/ui';
import { BookCover } from '../components/BookCard';
import { CONDITIONS, cx, fmtDate } from '../lib/utils';

const Cover = ({ l }: { l: any }) => <div className="aspect-[3/4] overflow-hidden bg-lavender-100 dark:bg-navy-800"><BookCover book={{ title: l.title, author: l.author, coverUrl: l.imageUrl }} /></div>;

export default function Exchange() {
  const [tab, setTab] = useState<'browse' | 'mine' | 'requests'>('browse');
  const [q, setQ] = useState(''); const dq = useDebounced(q); const [page, setPage] = useState(1);
  const browse = useFetch<{ items: any[]; pages: number }>(tab === 'browse' ? '/exchange/listings' : null, { q: dq, page, limit: 12 });
  const mine = useFetch<any[]>(tab === 'mine' ? '/exchange/listings/mine' : null);
  const reqs = useFetch<{ incoming: any[]; outgoing: any[] }>(tab === 'requests' ? '/exchange/requests' : null);
  const [create, setCreate] = useState(false); const [target, setTarget] = useState<any>(null); const [withdraw, setWithdraw] = useState<any>(null); const [busy, setBusy] = useState(false);
  const cats = useFetch<{ id: string; name: string }[]>('/books/categories');
  const [lf, setLf] = useState({ title: '', author: '', category: '', condition: 'Good', description: '', wantedInReturn: '', type: 'PEER' }); const [file, setFile] = useState<File | null>(null);
  const [rf, setRf] = useState({ offeredTitle: '', offeredAuthor: '', offeredCondition: 'Good', message: '' });
  const run = async (fn: () => Promise<any>, ok: string, after?: () => void) => { setBusy(true); try { await fn(); toast.success(ok); after?.(); browse.reload(); mine.reload(); reqs.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };

  const submitListing = (e: FormEvent) => { e.preventDefault(); run(async () => { const fd = new FormData(); Object.entries(lf).forEach(([k, v]) => v && fd.append(k, v)); if (file) fd.append('image', file); await api('/exchange/listings', { method: 'POST', form: fd }); }, 'Book listed for exchange', () => { setCreate(false); setFile(null); setLf({ ...lf, title: '', author: '', description: '', wantedInReturn: '' }); setTab('mine'); }); };
  const submitReq = (e: FormEvent) => { e.preventDefault(); run(() => api('/exchange/requests', { method: 'POST', body: { listingId: target.id, ...rf } }), 'Exchange request sent', () => { setTarget(null); setRf({ offeredTitle: '', offeredAuthor: '', offeredCondition: 'Good', message: '' }); }); };

  return (
    <div>
      <PageHeader title="Book Exchange" subtitle="Swap books with other members, in person or through the library." action={<button className="btn-primary" onClick={() => setCreate(true)}><Plus className="h-4 w-4" />List a book</button>} />
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-soft dark:bg-navy-900">{([['browse', 'Browse listings'], ['mine', 'My listings'], ['requests', 'Requests & history']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('rounded-lg px-4 py-2 text-sm font-semibold', tab === k ? 'bg-royal-500 text-white' : 'text-slate-500')}>{l}</button>)}</div>

      {tab === 'browse' && <>
        <div className="relative mb-5 max-w-md"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-10" placeholder="Search listings…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        {browse.loading ? <div className="grid grid-cols-2 gap-4 md:grid-cols-4"><CardSkeletons n={4} h="h-80" /></div> : browse.data?.items.length ? <><div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{browse.data.items.map((l) => (
          <div key={l.id} className="card overflow-hidden"><Cover l={l} /><div className="space-y-2 p-3.5"><div className="flex items-center justify-between"><Badge status="AVAILABLE">{l.condition}</Badge>{l.type === 'LIBRARY_MANAGED' && <span className="badge bg-royal-100 text-royal-700">Library-managed</span>}</div><h3 className="line-clamp-1 font-bold">{l.title}</h3><p className="line-clamp-1 text-xs text-slate-500">{l.author}</p>{l.wantedInReturn && <p className="line-clamp-1 text-xs text-slate-400">Wants: {l.wantedInReturn}</p>}<div className="flex items-center gap-2 text-xs text-slate-500"><Avatar name={l.owner.name} src={l.owner.avatarUrl} size={20} />{l.owner.name}</div><button className="btn-primary btn-sm w-full" onClick={() => setTarget(l)}><Repeat className="h-3.5 w-3.5" />Request exchange</button></div></div>))}</div><Pagination page={page} pages={browse.data.pages} onChange={setPage} /></>
          : <EmptyState icon={<Repeat className="h-7 w-7" />} title="No listings yet" text="Be the first to list a book for exchange." action={<button className="btn-primary" onClick={() => setCreate(true)}>List a book</button>} />}</>}

      {tab === 'mine' && (mine.loading ? <CardSkeletons n={3} h="h-28" /> : mine.data?.length ? <div className="grid gap-4 md:grid-cols-2">{mine.data.map((l) => <div key={l.id} className="card flex gap-4 p-4"><div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg"><BookCover book={{ title: l.title, author: l.author, coverUrl: l.imageUrl }} /></div><div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><h3 className="line-clamp-1 font-bold">{l.title}</h3><Badge status={l.status} /></div><p className="text-xs text-slate-500">{l.author} · {l.condition} · {fmtDate(l.createdAt)}</p><p className="mt-1 text-xs text-slate-400">{l._count.requests} request(s) · {l.type === 'PEER' ? 'Peer-to-peer' : 'Library-managed'}</p>{['AVAILABLE', 'RESERVED'].includes(l.status) && <button className="btn-ghost btn-sm mt-2 text-rose-600" onClick={() => setWithdraw(l)}><Trash2 className="h-3.5 w-3.5" />Withdraw</button>}</div></div>)}</div> : <EmptyState title="You haven't listed any books" action={<button className="btn-primary" onClick={() => setCreate(true)}>List a book</button>} />)}

      {tab === 'requests' && (reqs.loading ? <CardSkeletons n={3} h="h-24" /> : reqs.data && <div className="grid gap-6 lg:grid-cols-2">
        <section><h2 className="mb-3 font-bold">Incoming offers</h2>{reqs.data.incoming.length ? <div className="space-y-3">{reqs.data.incoming.map((r) => <div key={r.id} className="card p-4"><div className="flex justify-between gap-2"><div className="text-sm"><b>{r.requester.name}</b> offers <b>“{r.offeredTitle}”</b> for your <b>“{r.listing?.title}”</b></div><Badge status={r.status} /></div>{r.message && <p className="mt-1 text-xs italic text-slate-500">“{r.message}”</p>}<p className="mt-1 text-xs text-slate-400">{fmtDate(r.createdAt)} · {r.type === 'PEER' ? 'Peer' : 'Library-managed'}</p>
          {r.status === 'PENDING' && r.type === 'PEER' && <div className="mt-3 flex gap-2"><button className="btn-primary btn-sm" disabled={busy} onClick={() => run(() => api(`/exchange/requests/${r.id}/accept`, { method: 'POST' }), 'Offer accepted')}>Accept</button><button className="btn-secondary btn-sm" disabled={busy} onClick={() => run(() => api(`/exchange/requests/${r.id}/reject`, { method: 'POST' }), 'Offer declined')}>Decline</button></div>}
          {r.status === 'ACCEPTED' && r.type === 'PEER' && <button className="btn-primary btn-sm mt-3" disabled={busy} onClick={() => run(() => api(`/exchange/requests/${r.id}/complete`, { method: 'POST' }), 'Marked as completed')}>Mark exchange completed</button>}
          {r.type === 'LIBRARY_MANAGED' && r.status === 'PENDING' && <p className="mt-2 text-xs text-royal-600">Awaiting library staff decision.</p>}</div>)}</div> : <p className="text-sm text-slate-400">No offers received.</p>}</section>
        <section><h2 className="mb-3 font-bold">My requests</h2>{reqs.data.outgoing.length ? <div className="space-y-3">{reqs.data.outgoing.map((r) => <div key={r.id} className="card p-4"><div className="flex justify-between gap-2"><div className="text-sm">You offered <b>“{r.offeredTitle}”</b> for <b>“{r.listing?.title || r.book?.title}”</b></div><Badge status={r.status} /></div><p className="mt-1 text-xs text-slate-400">{fmtDate(r.createdAt)}{r.listing?.owner && ` · Owner: ${r.listing.owner.name}`}{r.adminNote && ` · Note: ${r.adminNote}`}</p>{r.status === 'PENDING' && <button className="btn-ghost btn-sm mt-2 text-rose-600" onClick={() => run(() => api(`/exchange/requests/${r.id}`, { method: 'DELETE' }), 'Request cancelled')}>Cancel</button>}</div>)}</div> : <p className="text-sm text-slate-400">You haven't requested any exchanges.</p>}</section>
      </div>)}

      <Modal open={create} onClose={() => setCreate(false)} title="List a book for exchange" wide>
        <form onSubmit={submitListing} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Title"><input className="input" required value={lf.title} onChange={(e) => setLf({ ...lf, title: e.target.value })} /></Field><Field label="Author"><input className="input" required value={lf.author} onChange={(e) => setLf({ ...lf, author: e.target.value })} /></Field></div>
          <div className="grid gap-3 sm:grid-cols-3"><Field label="Category"><select className="input" required value={lf.category} onChange={(e) => setLf({ ...lf, category: e.target.value })}><option value="">Select…</option>{cats.data?.map((c) => <option key={c.id}>{c.name}</option>)}</select></Field><Field label="Condition"><select className="input" value={lf.condition} onChange={(e) => setLf({ ...lf, condition: e.target.value })}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Exchange type"><select className="input" value={lf.type} onChange={(e) => setLf({ ...lf, type: e.target.value })}><option value="PEER">Physical (peer-to-peer)</option><option value="LIBRARY_MANAGED">Library-managed</option></select></Field></div>
          <Field label="Description"><textarea className="input" required minLength={5} value={lf.description} onChange={(e) => setLf({ ...lf, description: e.target.value })} /></Field>
          <Field label="What would you like in return? (optional)"><input className="input" value={lf.wantedInReturn} onChange={(e) => setLf({ ...lf, wantedInReturn: e.target.value })} /></Field>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed border-slate-300 p-3 text-sm dark:border-white/15"><ImagePlus className="h-5 w-5 text-royal-500" />{file ? file.name : 'Add a photo (JPEG/PNG/WebP, max 4 MB)'}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label>
          <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Publish listing</button></form>
      </Modal>
      <Modal open={!!target} onClose={() => setTarget(null)} title={`Offer a book for “${target?.title}”`}>
        <form onSubmit={submitReq} className="space-y-3"><Field label="Your book's title"><input className="input" required value={rf.offeredTitle} onChange={(e) => setRf({ ...rf, offeredTitle: e.target.value })} /></Field><Field label="Author"><input className="input" value={rf.offeredAuthor} onChange={(e) => setRf({ ...rf, offeredAuthor: e.target.value })} /></Field><Field label="Condition"><select className="input" value={rf.offeredCondition} onChange={(e) => setRf({ ...rf, offeredCondition: e.target.value })}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Message"><textarea className="input" maxLength={500} value={rf.message} onChange={(e) => setRf({ ...rf, message: e.target.value })} /></Field><button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Send request</button></form>
      </Modal>
      <ConfirmDialog open={!!withdraw} danger title="Withdraw listing?" message={`“${withdraw?.title}” will be removed and pending requests cancelled.`} confirmLabel="Withdraw" busy={busy} onCancel={() => setWithdraw(null)} onConfirm={() => run(() => api(`/exchange/listings/${withdraw.id}`, { method: 'DELETE' }), 'Listing withdrawn', () => setWithdraw(null))} />
    </div>
  );
}
