import { Link } from 'react-router-dom';
import { useState } from 'react';
import { BookText, Clock, Search } from 'lucide-react';
import { useDebounced, useFetch } from '../lib/hooks';
import { BookCover } from '../components/BookCard';
import { CardSkeletons, EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { timeAgo } from '../lib/utils';

export default function Ebooks() {
  const [q, setQ] = useState(''); const dq = useDebounced(q);
  const list = useFetch<any[]>('/ebooks', { q: dq });
  const recent = useFetch<any[]>('/ebooks/recent');
  return (
    <div className="space-y-8">
      <PageHeader title="E-book Reader" subtitle="Read supported titles in your browser. Only books the library has rights to distribute are listed." />
      {recent.data && recent.data.length > 0 && <section><h2 className="mb-3 flex items-center gap-2 font-bold"><Clock className="h-4 w-4 text-royal-500" />Continue reading</h2>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{recent.data.slice(0, 6).map((r) => { const pct = r.totalPages ? Math.round((r.page / r.totalPages) * 100) : 0; return (
          <Link key={r.id} to={`/ebooks/${r.ebookId}`} className="card card-hover flex gap-3 p-3"><div className="h-20 w-14 shrink-0 overflow-hidden rounded-md"><BookCover book={r.ebook.book} /></div><div className="min-w-0 flex-1"><div className="line-clamp-1 text-sm font-bold">{r.ebook.book.title}</div><div className="text-xs text-slate-500">Page {r.page}{r.totalPages ? ` of ${r.totalPages}` : ''} · {timeAgo(r.lastReadAt)}</div><div className="mt-2"><ProgressBar value={pct} tone="turq" /></div></div></Link>); })}</div></section>}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="font-bold">Available e-books</h2><div className="relative w-full max-w-xs"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-10" placeholder="Search e-books…" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
        {list.loading ? <div className="grid grid-cols-2 gap-4 md:grid-cols-4"><CardSkeletons n={4} h="h-72" /></div> : list.data?.length ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">{list.data.map((e) => (
          <Link key={e.id} to={`/ebooks/${e.id}`} className="card card-hover group overflow-hidden"><div className="aspect-[3/4] overflow-hidden"><BookCover book={e.book} /></div><div className="p-3.5"><div className="text-[11px] font-semibold uppercase text-royal-600">{e.book.category.name}</div><h3 className="line-clamp-2 text-sm font-bold">{e.book.title}</h3><p className="text-xs text-slate-500">{e.book.author}</p><p className="mt-1 text-[11px] text-slate-400">{e.pages} pages</p></div></Link>))}</div>
          : <EmptyState icon={<BookText className="h-7 w-7" />} title="No e-books found" text="Library staff add e-books once distribution rights are confirmed." />}
      </section>
    </div>
  );
}
