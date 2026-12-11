import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { Gift, ImagePlus, Heart } from 'lucide-react';
import { api, assetUrl, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { Badge, EmptyState, Field, PageHeader, Spinner } from '../components/ui';
import { CONDITIONS, fmtDate } from '../lib/utils';

export default function Donate() {
  const cats = useFetch<{ id: string; name: string }[]>('/books/categories');
  const mine = useFetch<any[]>('/donations/mine');
  const [f, setF] = useState({ title: '', author: '', category: '', condition: 'Good', description: '' });
  const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState(''); const [busy, setBusy] = useState(false);

  const pick = (fl?: File) => {
    if (!fl) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(fl.type)) return toast.error('Please choose a JPEG, PNG or WebP image');
    if (fl.size > 4 * 1024 * 1024) return toast.error('Image must be under 4 MB');
    setFile(fl); setPreview(URL.createObjectURL(fl));
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!file) return toast.error('Please upload a cover image');
    setBusy(true);
    try {
      const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); fd.append('image', file);
      await api('/donations', { method: 'POST', form: fd });
      toast.success('Donation submitted! Our team will review it shortly.');
      setF({ title: '', author: '', category: '', condition: 'Good', description: '' }); setFile(null); setPreview(''); mine.reload();
    } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <div>
      <PageHeader title="Donate a Book" subtitle="Share a book you've finished. Approved donations join the library for everyone." />
      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={submit} className="card space-y-4 p-6 lg:col-span-3">
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Book title"><input className="input" required maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Author"><input className="input" required maxLength={120} value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} /></Field></div>
          <div className="grid gap-4 sm:grid-cols-2"><Field label="Category"><select className="input" required value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Select…</option>{cats.data?.map((c) => <option key={c.id}>{c.name}</option>)}</select></Field><Field label="Condition"><select className="input" value={f.condition} onChange={(e) => setF({ ...f, condition: e.target.value })}>{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></Field></div>
          <Field label="Description" hint="At least 10 characters: edition, notes, markings…"><textarea className="input min-h-28" required minLength={10} maxLength={2000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="Cover image">
            <label className="flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed border-slate-300 p-4 transition hover:border-royal-400 dark:border-white/15">
              {preview ? <img src={preview} alt="Cover preview" className="h-24 w-16 rounded-md object-cover" /> : <span className="grid h-24 w-16 place-items-center rounded-md bg-lavender-100 text-royal-500 dark:bg-white/5"><ImagePlus className="h-6 w-6" /></span>}
              <span className="text-sm"><b>{file ? file.name : 'Click to upload'}</b><br /><span className="text-xs text-slate-400">JPEG, PNG or WebP · max 4 MB</span></span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
            </label>
          </Field>
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Gift className="h-4 w-4" />}Submit donation</button>
        </form>
        <div className="lg:col-span-2">
          <h2 className="mb-3 font-bold">My donations</h2>
          {mine.loading ? <div className="skeleton h-32" /> : mine.data?.length ? <div className="space-y-3">{mine.data.map((d) => (
            <div key={d.id} className="card flex gap-3 p-3">{d.coverUrl && <img src={assetUrl(d.coverUrl)} alt="" className="h-20 w-14 rounded-md object-cover" />}
              <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><h3 className="line-clamp-1 text-sm font-bold">{d.title}</h3><Badge status={d.status} /></div><p className="text-xs text-slate-500">{d.author} · {fmtDate(d.createdAt)}</p>{d.adminNote && <p className="mt-1 text-xs text-slate-500">Note: {d.adminNote}</p>}
                {d.status === 'APPROVED' && <p className="mt-1 text-xs text-royal-600">Approved! Please hand the book to the library desk.</p>}</div></div>))}</div>
            : <EmptyState icon={<Heart className="h-7 w-7" />} title="No donations yet" text="Your submitted books and their review status appear here." />}
        </div>
      </div>
    </div>
  );
}
