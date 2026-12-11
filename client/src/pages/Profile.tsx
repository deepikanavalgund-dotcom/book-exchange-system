import { FormEvent, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, Mail, ShieldCheck } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useAuth, User } from '../context/AuthContext';
import { Avatar, Field, PageHeader, Spinner } from '../components/ui';
import { fmtDate } from '../lib/utils';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({ name: user!.name, bio: user!.bio || '', institution: user!.institution || '', studentId: user!.studentId || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' }); const [busy, setBusy] = useState(false); const [up, setUp] = useState(false);
  const save = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await api<{ user: User }>('/users/me', { method: 'PATCH', body: f }); setUser(r.user); toast.success('Profile updated'); } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); } };
  const avatar = async (file?: File) => {
    if (!file) return; setUp(true);
    try { const fd = new FormData(); fd.append('image', file); const r = await api<{ user: User }>('/users/me/avatar', { method: 'POST', form: fd }); setUser(r.user); toast.success('Profile picture updated'); } catch (er) { toast.error(errMsg(er)); } finally { setUp(false); }
  };
  const changePw = async (e: FormEvent) => { e.preventDefault(); try { await api('/auth/change-password', { method: 'POST', body: user!.hasPassword ? pw : { newPassword: pw.newPassword } }); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '' }); } catch (er) { toast.error(errMsg(er)); } };
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Your profile" />
      <div className="card flex flex-wrap items-center gap-5 p-6">
        <div className="relative"><Avatar name={user!.name} src={user!.avatarUrl} size={80} /><label className="absolute -bottom-1 -right-1 grid h-8 w-8 cursor-pointer place-items-center rounded-full bg-royal-500 text-white shadow-glow" title="Change picture">{up ? <Spinner /> : <Camera className="h-4 w-4" />}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(e) => avatar(e.target.files?.[0])} /></label></div>
        <div><h2 className="text-xl font-bold">{user!.name}</h2><p className="flex items-center gap-1.5 text-sm text-slate-500"><Mail className="h-3.5 w-3.5" />{user!.email}{user!.emailVerified && <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-label="Verified" />}</p><p className="text-xs text-slate-400">Member since {fmtDate(user!.createdAt)} · {user!.role === 'ADMIN' ? 'Administrator' : 'Member'}</p></div>
      </div>
      <form onSubmit={save} className="card space-y-4 p-6"><h3 className="font-bold">Student / member details</h3>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Full name"><input className="input" required minLength={2} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="School / college / organisation"><input className="input" maxLength={120} value={f.institution} onChange={(e) => setF({ ...f, institution: e.target.value })} /></Field></div>
        <Field label="Student / member ID"><input className="input" maxLength={40} value={f.studentId} onChange={(e) => setF({ ...f, studentId: e.target.value })} /></Field>
        <Field label="Bio"><textarea className="input min-h-24" maxLength={500} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} /></Field>
        <button className="btn-primary" disabled={busy}>{busy && <Spinner />}Save changes</button></form>
      <form onSubmit={changePw} className="card space-y-4 p-6"><h3 className="font-bold">{user!.hasPassword ? 'Change password' : 'Set a password'}</h3>
        {user!.hasPassword && <Field label="Current password"><input className="input" type="password" autoComplete="current-password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>}
        <Field label="New password" hint="8+ characters with upper, lower and a number"><input className="input" type="password" autoComplete="new-password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
        <button className="btn-secondary">Update password</button></form>
    </div>
  );
}
