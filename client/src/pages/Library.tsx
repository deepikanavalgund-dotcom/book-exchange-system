import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, Library as LibraryIcon } from 'lucide-react';
import { useFetch, useDebounced } from '../lib/hooks';
import { BookCard, Book } from '../components/BookCard';
import { CardSkeletons, EmptyState, PageHeader, Pagination } from '../components/ui';
import { cx } from '../lib/utils';

interface Cat { id: string; name: string; slug: string; _count: { books: number } }

export default function Library() {
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState(sp.get('q') || '');
  const dq = useDebounced(q);
  const category = sp.get('category') || ''; const availability = sp.get('availability') || ''; const sort = sp.get('sort') || 'popular'; const page = parseInt(sp.get('page') || '1');
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  useEffect(() => { if (dq !== (sp.get('q') || '')) set('q', dq); /* eslint-disable-next-line */ }, [dq]);
  const cats = useFetch<Cat[]>('/books/categories');
  const { data, loading, error } = useFetch<{ items: Book[]; total: number; pages: number }>('/books', { q: sp.get('q') || '', category, availability, sort, page, limit: 12 });
  return (
    <div>
      <PageHeader title="Digital Library" subtitle={data ? `${data.total} book${data.total === 1 ? '' : 's'} found` : 'Browse the collection'} />
      <div className="card mb-5 flex flex-col gap-3 p-3 md:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input className="input !pl-10" placeholder="Search title, author, category or ISBN…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search books" /></div>
        <div className="flex gap-2">
          <select className="input !w-auto" value={availability} onChange={(e) => set('availability', e.target.value)} aria-label="Availability"><option value="">All availability</option><option value="available">Available now</option><option value="unavailable">Checked out</option><option value="ebook">E-book available</option></select>
          <select className="input !w-auto" value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="Sort"><option value="popular">Most popular</option><option value="recent">Recently added</option><option value="title">Title A–Z</option></select>
        </div>
      </div>
      <div className="mb-6 flex gap-2 overflow-x-auto pb-1">
        <SlidersHorizontal className="my-auto h-4 w-4 shrink-0 text-slate-400" />
        {[{ slug: '', name: 'All' }, ...(cats.data || [])].map((c: any) => <button key={c.slug} onClick={() => set('category', c.slug)} className={cx('shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition', category === c.slug ? 'border-royal-500 bg-royal-500 text-white' : 'border-slate-200 bg-white hover:border-royal-300 dark:border-white/10 dark:bg-navy-900')}>{c.name}</button>)}
      </div>
      {error && <div className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {loading ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6"><CardSkeletons n={12} h="h-72" /></div>
        : data && data.items.length ? <><div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{data.items.map((b, i) => <BookCard key={b.id} book={b} index={i} />)}</div><Pagination page={page} pages={data.pages} onChange={(p) => set('page', String(p))} /></>
        : <EmptyState icon={<LibraryIcon className="h-7 w-7" />} title="No books match your search" text="Try a different keyword or clear the filters." action={<button className="btn-secondary" onClick={() => { setQ(''); setSp({}); }}>Clear filters</button>} />}
    </div>
  );
}
