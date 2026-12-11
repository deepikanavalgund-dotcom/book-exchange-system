import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import toast from 'react-hot-toast';
import { ArrowLeft, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Search, ZoomIn, ZoomOut, X } from 'lucide-react';
import { API_BASE, api, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { localDay } from '../lib/utils';
import { Spinner } from '../components/ui';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export default function EbookReader() {
  const { id } = useParams();
  const meta = useFetch<any>(`/ebooks/${id}`);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [doc, setDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1); const [scale, setScale] = useState(1.2); const [err, setErr] = useState(''); const [rendering, setRendering] = useState(false);
  const [bookmarks, setBookmarks] = useState<{ page: number; note?: string }[]>([]);
  const [panel, setPanel] = useState<'' | 'search' | 'marks'>('');
  const [q, setQ] = useState(''); const [results, setResults] = useState<{ page: number; snippet: string }[]>([]); const [searching, setSearching] = useState(false);
  const textCache = useRef<Record<number, string>>({}); const furthest = useRef(0); const started = useRef(false);

  // Load PDF through the authenticated API (cookie), never via a public URL.
  useEffect(() => {
    if (!meta.data) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/ebooks/${id}/file`, { credentials: 'include' });
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Could not load the PDF');
        const pdf = await pdfjs.getDocument({ data: await res.arrayBuffer() }).promise;
        if (cancelled) return;
        setDoc(pdf); setBookmarks(meta.data.bookmarks); furthest.current = meta.data.progress?.page || 0;
        setPage(Math.min(meta.data.progress?.page || 1, pdf.numPages));
      } catch (e) { setErr(errMsg(e)); }
    })();
    return () => { cancelled = true; };
  }, [meta.data, id]);

  // Render the current page
  useEffect(() => {
    if (!doc || !canvasRef.current) return;
    let task: pdfjs.RenderTask | null = null; let dead = false; setRendering(true);
    doc.getPage(page).then((p) => {
      if (dead) return;
      const vp = p.getViewport({ scale }); const dpr = window.devicePixelRatio || 1; const c = canvasRef.current!;
      c.width = vp.width * dpr; c.height = vp.height * dpr; c.style.width = `${vp.width}px`; c.style.height = `${vp.height}px`;
      task = p.render({ canvasContext: c.getContext('2d')!, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task.promise.then(() => !dead && setRendering(false)).catch(() => {});
    });
    return () => { dead = true; task?.cancel(); };
  }, [doc, page, scale]);

  // Save progress (debounced); credit a page to today's reading goal when reaching a new furthest page.
  useEffect(() => {
    if (!doc) return;
    if (!started.current) { started.current = true; return; }
    const t = setTimeout(() => {
      const gained = page > furthest.current ? Math.min(page - furthest.current, 5) : 0; if (page > furthest.current) furthest.current = page;
      api(`/ebooks/${id}/progress?day=${localDay()}`, { method: 'PUT', body: { page, totalPages: doc.numPages, pagesDelta: gained } }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [page, doc, id]);

  const go = useCallback((n: number) => doc && setPage(Math.max(1, Math.min(doc.numPages, n))), [doc]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (e.key === 'ArrowRight') go(page + 1); if (e.key === 'ArrowLeft') go(page - 1); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [go, page]);

  const marked = bookmarks.some((b) => b.page === page);
  const toggleMark = async () => {
    try {
      if (marked) { await api(`/ebooks/${id}/bookmarks/${page}`, { method: 'DELETE' }); setBookmarks((b) => b.filter((x) => x.page !== page)); }
      else { await api(`/ebooks/${id}/bookmarks`, { method: 'POST', body: { page } }); setBookmarks((b) => [...b, { page }].sort((a, c) => a.page - c.page)); toast.success(`Bookmarked page ${page}`); }
    } catch (e) { toast.error(errMsg(e)); }
  };

  const search = async (e: React.FormEvent) => {
    e.preventDefault(); if (!doc || q.trim().length < 2) return; setSearching(true); const out: { page: number; snippet: string }[] = []; const needle = q.trim().toLowerCase();
    for (let p = 1; p <= doc.numPages; p++) {
      if (textCache.current[p] === undefined) { const tc = await (await doc.getPage(p)).getTextContent(); textCache.current[p] = tc.items.map((i: any) => i.str).join(' '); }
      const t = textCache.current[p]; const i = t.toLowerCase().indexOf(needle);
      if (i >= 0) out.push({ page: p, snippet: '…' + t.slice(Math.max(0, i - 40), i + needle.length + 60) + '…' });
    }
    setResults(out); setSearching(false); if (!out.length) toast('No matches found');
  };

  if (meta.loading) return <div className="skeleton h-96" />;
  if (meta.error || err) return <div className="card p-8 text-center"><p className="text-rose-600">{meta.error || err}</p><Link to="/ebooks" className="btn-secondary mt-4">Back to e-books</Link></div>;
  const book = meta.data.book;
  return (
    <div>
      <div className="card sticky top-16 z-10 mb-4 flex flex-wrap items-center gap-2 p-2.5">
        <Link to="/ebooks" className="btn-ghost btn-sm"><ArrowLeft className="h-4 w-4" /></Link>
        <div className="mr-auto min-w-0"><div className="truncate text-sm font-bold">{book.title}</div><div className="truncate text-xs text-slate-500">{book.author}</div></div>
        <button className="btn-secondary btn-sm" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        <span className="text-sm tabular-nums"><input aria-label="Page number" className="input !w-14 !px-2 !py-1 text-center" value={page} onChange={(e) => go(parseInt(e.target.value) || 1)} /> / {doc?.numPages ?? '–'}</span>
        <button className="btn-secondary btn-sm" onClick={() => go(page + 1)} disabled={!doc || page >= doc.numPages} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
        <span className="mx-1 hidden h-6 w-px bg-slate-200 sm:block dark:bg-white/10" />
        <button className="btn-ghost btn-sm" onClick={() => setScale((s) => Math.max(.5, +(s - .2).toFixed(1)))} aria-label="Zoom out"><ZoomOut className="h-4 w-4" /></button><span className="w-10 text-center text-xs">{Math.round(scale * 100)}%</span><button className="btn-ghost btn-sm" onClick={() => setScale((s) => Math.min(3, +(s + .2).toFixed(1)))} aria-label="Zoom in"><ZoomIn className="h-4 w-4" /></button>
        <button className="btn-ghost btn-sm" onClick={toggleMark} aria-label="Bookmark this page">{marked ? <BookmarkCheck className="h-4 w-4 text-royal-500" /> : <Bookmark className="h-4 w-4" />}</button>
        <button className={`btn-ghost btn-sm ${panel === 'marks' ? 'bg-lavender-100' : ''}`} onClick={() => setPanel(panel === 'marks' ? '' : 'marks')}>Bookmarks ({bookmarks.length})</button>
        <button className={`btn-ghost btn-sm ${panel === 'search' ? 'bg-lavender-100' : ''}`} onClick={() => setPanel(panel === 'search' ? '' : 'search')} aria-label="Search in document"><Search className="h-4 w-4" /></button>
      </div>
      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="relative flex-1 overflow-auto rounded-2xl bg-slate-200 p-4 dark:bg-navy-900" style={{ maxHeight: 'calc(100vh - 11rem)' }}>
          {!doc && <div className="grid h-64 place-items-center"><Spinner className="h-6 w-6" /></div>}
          <div className="mx-auto w-fit shadow-xl"><canvas ref={canvasRef} className={rendering ? 'opacity-70' : ''} aria-label={`Page ${page}`} /></div>
        </div>
        {panel && <aside className="card w-full shrink-0 p-4 lg:w-72"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold">{panel === 'search' ? 'Search in document' : 'Bookmarks'}</h2><button className="btn-ghost btn-sm" onClick={() => setPanel('')}><X className="h-4 w-4" /></button></div>
          {panel === 'search' ? <><form onSubmit={search} className="flex gap-2"><input className="input" placeholder="Find text…" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn-primary btn-sm" disabled={searching}>{searching ? <Spinner /> : 'Go'}</button></form>
            <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">{results.map((r, i) => <li key={i}><button className="w-full rounded-lg p-2 text-left text-xs hover:bg-lavender-100 dark:hover:bg-white/5" onClick={() => go(r.page)}><b className="text-royal-600">Page {r.page}</b><br />{r.snippet}</button></li>)}</ul></>
            : bookmarks.length ? <ul className="space-y-1">{bookmarks.map((b) => <li key={b.page}><button className="w-full rounded-lg p-2 text-left text-sm hover:bg-lavender-100 dark:hover:bg-white/5" onClick={() => go(b.page)}>Page {b.page}</button></li>)}</ul> : <p className="text-sm text-slate-400">No bookmarks yet. Tap the bookmark icon to save a page.</p>}
        </aside>}
      </div>
      <p className="mt-3 text-center text-xs text-slate-400">Digital distribution rights: {meta.data.rightsNote}</p>
    </div>
  );
}
