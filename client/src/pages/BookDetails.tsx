import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BookOpen, Heart, Repeat, BookMarked, ArrowLeft, Hash, Calendar, FileText, Languages, Building2 } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { Book, BookCard, BookCover } from '../components/BookCard';
import { Badge, ConfirmDialog, Field, Modal, Skeleton, Spinner } from '../components/ui';
import { CONDITIONS } from '../lib/utils';

type Detail = Book & { me: { wishlisted: boolean; pendingRequest: boolean; activeLoan: boolean } | null; related: Book[] };

export default function BookDetails() {
  const { id } = useParams(); const nav = useNavigate();
  const { data: b, loading, error, reload } = useFetch<Detail>(`/books/${id}`);
  const [confirm, setConfirm] = useState(false); const [days, setDays] = useState(14); const [busy, setBusy] = useState(false); const [ex, setEx] = useState(false);
  const [exf, setExf] = useState({ offeredTitle: '', offeredAuthor: '', offeredCondition: 'Good', message: '' });

  if (loading) return <div className="grid gap-8 md:grid-cols-3"><div className="skeleton aspect-[3/4]" /><div className="space-y-4 md:col-span-2"><Skeleton className="h-8 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-32" /></div></div>;
  if (error || !b) return <div className="card p-8 text-center"><p className="text-rose-600">{error || 'Book not found'}</p><Link to="/library" className="btn-secondary mt-4">Back to library</Link></div>;
  const ok = b.availableCopies > 0;
  const act = async (fn: () => Promise<any>, msg: string) => { setBusy(true); try { await fn(); toast.success(msg); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };

  const borrow = () => act(async () => { await api('/borrow/request', { method: 'POST', body: { bookId: b.id, days } }); setConfirm(false); }, 'Borrow request sent. You will be notified once approved.');
  const wish = () => act(() => b.me?.wishlisted ? api(`/wishlist/${b.id}`, { method: 'DELETE' }) : api(`/wishlist/${b.id}`, { method: 'POST' }), b.me?.wishlisted ? 'Removed from wishlist' : 'Added to wishlist');
  const exchange = async (e: React.FormEvent) => { e.preventDefault(); await act(async () => { await api('/exchange/requests', { method: 'POST', body: { bookId: b.id, ...exf } }); setEx(false); }, 'Exchange request sent to the library'); };

  return (
    <div>
      <button onClick={() => nav(-1)} className="btn-ghost btn-sm mb-4"><ArrowLeft className="h-4 w-4" />Back</button>
      <div className="grid gap-8 md:grid-cols-3">
        <div><div className="card aspect-[3/4] overflow-hidden shadow-glow"><BookCover book={b} /></div></div>
        <div className="md:col-span-2">
          <Badge>{b.category.name}</Badge>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{b.title}</h1>
          <p className="mt-1 text-lg text-slate-500">by {b.author}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3"><Badge status={ok ? 'AVAILABLE' : 'REJECTED'}>{ok ? `${b.availableCopies} of ${b.totalCopies} available` : `Unavailable (${b.totalCopies} total)`}</Badge>{b.hasEbook && <span className="badge bg-turq-300/40 text-teal-800">E-book available</span>}<span className="text-xs text-slate-400">{b.borrowCount} loans</span></div>
          <p className="mt-6 leading-relaxed text-slate-600 dark:text-slate-300">{b.description || 'No description available.'}</p>
          <div className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[[Hash, 'ISBN', b.isbn], [Calendar, 'Published', b.publishedYear], [FileText, 'Pages', b.pages], [Languages, 'Language', b.language], [Building2, 'Publisher', b.publisher]].filter((x) => x[2]).map(([I, l, v]: any) => <div key={l} className="card flex items-center gap-2 p-3"><I className="h-4 w-4 text-royal-500" /><div><div className="text-[11px] text-slate-400">{l}</div><div className="font-semibold">{v}</div></div></div>)}</div>
          <div className="mt-8 flex flex-wrap gap-3">
            <button className="btn-primary" disabled={!ok || busy || !!b.me?.pendingRequest || !!b.me?.activeLoan} onClick={() => setConfirm(true)}><BookMarked className="h-4 w-4" />{b.me?.activeLoan ? 'Already borrowed' : b.me?.pendingRequest ? 'Request pending' : ok ? 'Borrow Book' : 'Unavailable'}</button>
            <button className="btn-secondary" onClick={wish} disabled={busy}><Heart className={`h-4 w-4 ${b.me?.wishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />{b.me?.wishlisted ? 'In Wishlist' : 'Add to Wishlist'}</button>
            <button className="btn-secondary" onClick={() => setEx(true)}><Repeat className="h-4 w-4" />Request Exchange</button>
            {b.hasEbook && b.ebookId && <Link to={`/ebooks/${b.ebookId}`} className="btn bg-turq-400 text-navy-900 hover:bg-turq-300"><BookOpen className="h-4 w-4" />Read E-book</Link>}
          </div>
          {!ok && <p className="mt-3 text-xs text-slate-500">All copies are out. Add it to your wishlist and we’ll notify you the moment it is back.</p>}
          {b.authorBio && <div className="mt-8"><h2 className="text-lg font-bold">About the author</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{b.authorBio}</p></div>}
        </div>
      </div>
      {b.related.length > 0 && <section className="mt-14"><h2 className="mb-4 text-xl font-bold">More in {b.category.name}</h2><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{b.related.map((r, i) => <BookCard key={r.id} book={r} index={i} />)}</div></section>}

      <ConfirmDialog open={confirm} title="Borrow this book?" message={`Send a request to borrow “${b.title}”. Library staff will review it, and you’ll be notified.`} confirmLabel="Send request" busy={busy} onConfirm={borrow} onCancel={() => setConfirm(false)}>
        <Field label="Loan period"><select className="input" value={days} onChange={(e) => setDays(+e.target.value)}>{[7, 14, 21, 28].map((d) => <option key={d} value={d}>{d} days</option>)}</select></Field>
      </ConfirmDialog>
      <Modal open={ex} onClose={() => setEx(false)} title="Request a library-managed exchange">
        <form onSubmit={exchange} className="space-y-3"><p className="text-sm text-slate-500">Offer one of your books in exchange for “{b.title}”. Library staff review and arrange the swap.</p>
          <Field label="Your book's title"><input className="input" required value={exf.offeredTitle} onChange={(e) => setExf({ ...exf, offeredTitle: e.target.value })} /></Field>
          <Field label="Author"><input className="input" value={exf.offeredAuthor} onChange={(e) => setExf({ ...exf, offeredAuthor: e.target.value })} /></Field>
          <Field label="Condition"><select className="input" value={exf.offeredCondition} onChange={(e) => setExf({ ...exf, offeredCondition: e.target.value })}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Message (optional)"><textarea className="input" maxLength={500} value={exf.message} onChange={(e) => setExf({ ...exf, message: e.target.value })} /></Field>
          <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Send request</button></form>
      </Modal>
    </div>
  );
}
