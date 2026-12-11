import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { Mail, MapPin, Clock, Send } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { Spinner } from '../components/ui';
import { useAuth } from '../context/AuthContext';

export default function Contact() {
  const { user } = useAuth();
  const [f, setF] = useState({ name: user?.name || '', email: user?.email || '', subject: '', message: '' }); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await api<{ message: string }>('/contact', { method: 'POST', body: f }); toast.success(r.message); setF({ ...f, subject: '', message: '' }); } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); } };
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-5">
      <div className="lg:col-span-2"><h1 className="text-4xl font-extrabold">Get in touch</h1><p className="mt-3 text-slate-500">Questions about membership, donations or the collection? Send us a message and a librarian will reply.</p>
        <ul className="mt-8 space-y-5 text-sm">{[[MapPin, '12 Reading Lane, Community Centre'], [Mail, 'hello@openshelf.example'], [Clock, 'Mon–Sat · 9:00–18:00']].map(([I, t]: any) => <li key={t} className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-royal-50 text-royal-600 dark:bg-royal-500/15"><I className="h-4 w-4" /></span>{t}</li>)}</ul></div>
      <form onSubmit={submit} className="card space-y-4 p-6 lg:col-span-3">
        <div className="grid gap-4 sm:grid-cols-2"><div><label className="label">Name</label><input className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div><div><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div></div>
        <div><label className="label">Subject</label><input className="input" required minLength={3} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div>
        <div><label className="label">Message</label><textarea className="input min-h-32" required minLength={10} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
        <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Send className="h-4 w-4" />}Send message</button>
      </form>
    </div>
  );
}
