import { FormEvent, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BookText, Edit3, FileText, Layers, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { useDebounced, useFetch } from '../../lib/hooks';
import { Badge, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Pagination, Spinner, CardSkeletons } from '../../components/ui';
import { BookCover } from '../../components/BookCard';

const blank = { title: '', author: '', authorBio: '', isbn: '', description: '', publisher: '', publishedYear: '', pages: '', language: 'English', categoryId: '', copies: '1' };

export default function Books() {
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const dq = useDebounced(q);
  const { data, loading, reload } = useFetch<{ items: any[]; pages: number; total: number }>('/admin/books', { q: dq, page, limit: 12 });
  const cats = useFetch<any[]>('/books/categories');
  const [form, setForm] = useState<{ id?: string; v: typeof blank; file: File | null } | null>(null);
  const [del, setDel] = useState<any>(null); const [inv, setInv] = useState<any>(null); const [eb, setEb] = useState<any>(null); const [catOpen, setCatOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<any>, ok: string, after?: () => void) => { setBusy(true); try { await fn(); toast.success(ok); reload(); cats.reload(); after?.(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };

  const edit = (b?: any) => setForm(b ? { id: b.id, file: null, v: { title: b.title, author: b.author, authorBio: b.authorBio || '', isbn: b.isbn || '', description: b.description || '', publisher: b.publisher || '', publishedYear: b.publishedYear ? String(b.publishedYear) : '', pages: b.pages ? String(b.pages) : '', language: b.language || 'English', categoryId: b.categoryId, copies: '0' } }
    : { v: { ...blank, categoryId: cats.data?.[0]?.id || '' }, file: null });
  const save = (e: FormEvent) => {
    e.preventDefault(); if (!form) return;
    const fd = new FormData();
    Object.entries(form.v).forEach(([k, v]) => { if (form.id && k === 'copies') return; if (v !== '') fd.append(k, v as string); });
    if (form.file) fd.append('image', form.file);
    run(() => api(form.id ? `/admin/books/${form.id}` : '/admin/books', { method: form.id ? 'PATCH' : 'POST', form: fd }), form.id ? 'Book updated' : 'Book added', () => setForm(null));
  };
  const set = (k: keyof typeof blank, v: string) => form && setForm({ ...form, v: { ...form.v, [k]: v } });

  return (
    <div>
      <PageHeader title="Books & inventory" subtitle={data ? `${data.total} titles` : ''} action={<div className="flex gap-2"><button className="btn-secondary" onClick={() => setCatOpen(true)}><Tags className="h-4 w-4" />Categories</button><button className="btn-primary" onClick={() => edit()}><Plus className="h-4 w-4" />Add book</button></div>} />
      <div className="relative mb-4 max-w-sm"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search title, author or ISBN" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      {loading && !data ? <CardSkeletons n={4} h="h-20" /> : !data?.items.length ? <EmptyState title="No books found" action={<button className="btn-primary" onClick={() => edit()}>Add the first book</button>} /> : <div className="table-wrap card"><table><thead><tr><th>Book</th><th>Category</th><th>Copies</th><th>E-book</th><th /></tr></thead><tbody>{data.items.map((b) => (
        <tr key={b.id}><td><div className="flex items-center gap-3"><div className="h-14 w-10 shrink-0 overflow-hidden rounded-md"><BookCover book={b} /></div><div className="min-w-0"><div className="line-clamp-1 font-semibold">{b.title}</div><div className="text-xs text-slate-500">{b.author}{b.isbn && ` · ${b.isbn}`}</div></div></div></td>
          <td>{b.category?.name}</td><td><b>{b.availableCopies}</b><span className="text-slate-400"> / {b.totalCopies} available</span></td><td>{b.ebook ? <Badge status={b.ebook.rightsConfirmed ? 'APPROVED' : 'PENDING'}>{b.ebook.rightsConfirmed ? 'Available' : 'Rights?'}</Badge> : <span className="text-slate-400">—</span>}</td>
          <td><div className="flex justify-end gap-1">
            <button className="btn-ghost btn-sm" title="Edit" aria-label="Edit book" onClick={() => edit(b)}><Edit3 className="h-4 w-4" /></button>
            <button className="btn-ghost btn-sm" title="Inventory" aria-label="Manage inventory" onClick={() => setInv(b)}><Layers className="h-4 w-4" /></button>
            <button className="btn-ghost btn-sm" title="E-book" aria-label="Manage e-book" onClick={() => setEb(b)}><BookText className="h-4 w-4" /></button>
            <button className="btn-ghost btn-sm !text-rose-600" title="Delete" aria-label="Delete book" onClick={() => setDel(b)}><Trash2 className="h-4 w-4" /></button></div></td></tr>))}</tbody></table></div>}
      <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit book' : 'Add a book'} wide>
        {form && <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Title"><input required className="input" value={form.v.title} maxLength={200} onChange={(e) => set('title', e.target.value)} /></Field></div>
          <Field label="Author"><input required className="input" value={form.v.author} onChange={(e) => set('author', e.target.value)} /></Field>
          <Field label="Category"><select required className="input" value={form.v.categoryId} onChange={(e) => set('categoryId', e.target.value)}>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="ISBN"><input className="input" value={form.v.isbn} onChange={(e) => set('isbn', e.target.value)} placeholder="978-…" /></Field>
          <Field label="Publisher"><input className="input" value={form.v.publisher} onChange={(e) => set('publisher', e.target.value)} /></Field>
          <Field label="Year"><input type="number" className="input" value={form.v.publishedYear} onChange={(e) => set('publishedYear', e.target.value)} /></Field>
          <Field label="Pages"><input type="number" className="input" value={form.v.pages} onChange={(e) => set('pages', e.target.value)} /></Field>
          {!form.id && <Field label="Initial copies"><input type="number" min={0} max={100} className="input" value={form.v.copies} onChange={(e) => set('copies', e.target.value)} /></Field>}
          <Field label="Language"><input className="input" value={form.v.language} onChange={(e) => set('language', e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="Description"><textarea className="input min-h-24" value={form.v.description} maxLength={5000} onChange={(e) => set('description', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="About the author"><textarea className="input min-h-16" value={form.v.authorBio} maxLength={1500} onChange={(e) => set('authorBio', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Cover image" hint="JPG, PNG or WebP, up to 5 MB."><input type="file" accept="image/jpeg,image/png,image/webp" className="input" onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })} /></Field></div>
          <div className="mt-2 flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button><button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save book</button></div></form>}
      </Modal>
      <ConfirmDialog open={!!del} danger title="Delete book?" message={`Permanently delete “${del?.title}” and all its copies? Books with active loans cannot be deleted.`} confirmLabel="Delete" busy={busy} onCancel={() => setDel(null)} onConfirm={() => run(() => api(`/admin/books/${del.id}`, { method: 'DELETE' }), 'Book deleted', () => setDel(null))} />
      {inv && <Inventory book={inv} onClose={() => { setInv(null); reload(); }} />}
      {eb && <EbookModal book={eb} onClose={() => { setEb(null); reload(); }} />}
      <Categories open={catOpen} onClose={() => { setCatOpen(false); cats.reload(); }} cats={cats.data || []} />
    </div>
  );
}

function Inventory({ book, onClose }: { book: any; onClose: () => void }) {
  const { data, reload } = useFetch<any[]>(`/admin/books/${book.id}/copies`);
  const [n, setN] = useState('1'); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<any>, ok: string) => { setBusy(true); try { await fn(); toast.success(ok); reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  return (
    <Modal open onClose={onClose} title={`Inventory: ${book.title}`} wide>
      <form className="mb-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); run(() => api(`/admin/books/${book.id}/copies`, { method: 'POST', body: { count: Number(n) || 1 } }), 'Copies added'); }}>
        <div className="w-32"><Field label="Add copies"><input type="number" min={1} max={50} className="input" value={n} onChange={(e) => setN(e.target.value)} /></Field></div><button className="btn-primary" disabled={busy}>Add</button></form>
      <div className="table-wrap"><table><thead><tr><th>Barcode</th><th>Condition</th><th>Source</th><th>Status</th><th /></tr></thead><tbody>{data?.map((c) => <tr key={c.id}><td className="font-mono text-xs">{c.barcode}</td><td>{c.condition}</td><td>{c.source?.toLowerCase()}</td><td><Badge status={c.status === 'BORROWED' ? 'ACTIVE' : c.status === 'AVAILABLE' ? 'AVAILABLE' : 'REJECTED'}>{c.status.toLowerCase().replace(/^\w/, (x: string) => x.toUpperCase())}</Badge></td>
        <td className="text-right">{c.status !== 'BORROWED' && <select className="input !w-auto !py-1 text-xs" value={c.status} aria-label="Copy status" onChange={(e) => run(() => api(`/admin/copies/${c.id}`, { method: 'PATCH', body: { status: e.target.value } }), 'Copy updated')}><option value="AVAILABLE">Available</option><option value="MAINTENANCE">Maintenance</option><option value="LOST">Lost</option></select>}</td></tr>)}</tbody></table></div>
    </Modal>
  );
}

function EbookModal({ book, onClose }: { book: any; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null); const [note, setNote] = useState(book.ebook?.rightsNote || ''); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!file) return toast.error('Choose a PDF');
    const fd = new FormData(); fd.append('file', file); fd.append('rightsConfirmed', 'true'); fd.append('rightsNote', note);
    setBusy(true); try { await api(`/admin/books/${book.id}/ebook`, { method: 'POST', form: fd }); toast.success('E-book published'); onClose(); } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`E-book: ${book.title}`}>
      {book.ebook && <div className="mb-4 flex items-center justify-between rounded-xl bg-turq-300/20 p-3 text-sm"><span className="flex items-center gap-2"><FileText className="h-4 w-4" />A digital copy is published. Uploading replaces it.</span><button className="btn-ghost btn-sm !text-rose-600" onClick={async () => { try { await api(`/admin/books/${book.id}/ebook`, { method: 'DELETE' }); toast.success('E-book removed'); onClose(); } catch (er) { toast.error(errMsg(er)); } }}>Remove</button></div>}
      <form onSubmit={submit} className="space-y-3">
        <Field label="PDF file" hint="Up to 25 MB."><input type="file" accept="application/pdf" className="input" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
        <Field label="Distribution rights"><input className="input" placeholder="e.g. Public domain · Licensed from publisher until 2030" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-royal-500" checked={ok} onChange={(e) => setOk(e.target.checked)} />I confirm the library holds the rights to distribute this digital copy to members.</label>
        <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy || !ok || note.trim().length < 5 || !file}>{busy && <Spinner />}Publish e-book</button></div></form>
    </Modal>
  );
}

function Categories({ open, onClose, cats }: { open: boolean; onClose: () => void; cats: any[] }) {
  const [list, setList] = useState(cats); const [name, setName] = useState('');
  useEffect(() => setList(cats), [cats]);
  const refresh = () => api<any[]>('/books/categories').then(setList);
  const run = async (fn: () => Promise<any>) => { try { await fn(); await refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <Modal open={open} onClose={onClose} title="Manage categories">
      <form className="mb-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return; run(() => api('/admin/categories', { method: 'POST', body: { name: name.trim() } })).then(() => setName('')); }}><input className="input" placeholder="New category" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn-primary">Add</button></form>
      <ul className="divide-y divide-slate-100 dark:divide-white/5">{list.map((c) => <li key={c.id} className="flex items-center gap-2 py-2 text-sm"><span className="flex-1">{c.name}</span><span className="text-xs text-slate-400">{c._count?.books ?? 0} books</span>
        <button className="btn-ghost btn-sm" aria-label={`Rename ${c.name}`} onClick={() => { const n = prompt('Rename category', c.name); if (n && n.trim().length >= 2) run(() => api(`/admin/categories/${c.id}`, { method: 'PATCH', body: { name: n.trim() } })); }}><Edit3 className="h-3.5 w-3.5" /></button>
        <button className="btn-ghost btn-sm !text-rose-600" aria-label={`Delete ${c.name}`} onClick={() => { if (confirm(`Delete category “${c.name}”?`)) run(() => api(`/admin/categories/${c.id}`, { method: 'DELETE' })); }}><Trash2 className="h-3.5 w-3.5" /></button></li>)}</ul>
    </Modal>
  );
}
