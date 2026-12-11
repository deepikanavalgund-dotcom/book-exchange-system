import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BookOpen, Shield, Eye, EyeOff, CheckCircle2, MailCheck } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useAuth, User } from '../context/AuthContext';
import { GoogleButton } from '../components/GoogleButton';
import { Spinner } from '../components/ui';
import { ThemeToggle, Logo } from '../components/Layouts';

function AuthShell({ title, subtitle, children, admin }: { title: string; subtitle: string; children: ReactNode; admin?: boolean }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className={`relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between ${admin ? 'bg-navy-950' : 'bg-gradient-to-br from-navy-900 via-navy-800 to-royal-700'}`}>
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-royal-500/30 blur-3xl" /><div className="absolute -bottom-24 left-10 h-80 w-80 rounded-full bg-turq-400/20 blur-3xl" />
        <div className="relative"><Logo light /></div>
        <div className="relative">
          <div className="mb-6 grid h-14 w-14 place-items-center rounded-2xl bg-white/10 backdrop-blur">{admin ? <Shield className="h-7 w-7 text-turq-300" /> : <BookOpen className="h-7 w-7 text-turq-300" />}</div>
          <h2 className="font-display text-4xl font-extrabold leading-tight !text-white">{admin ? 'Library in-charge portal' : <>Read. Share. Learn.<br />Grow Together.</>}</h2>
          <p className="mt-4 max-w-md text-slate-300">{admin ? 'Manage members, inventory, donations, loans and exchanges. Access is limited to approved administrator accounts.' : 'Borrow books, donate the ones you have finished, swap with neighbours, read online and build a study streak.'}</p>
        </div>
        <p className="relative text-xs text-slate-400">© OpenShelf Digital Public Library</p>
      </div>
      <div className="flex flex-col">
        <div className="flex justify-between p-4 lg:justify-end"><div className="lg:hidden"><Logo /></div><ThemeToggle /></div>
        <div className="flex flex-1 items-center justify-center px-4 pb-10">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
            <h1 className="text-3xl font-extrabold">{title}</h1><p className="mb-6 mt-1 text-sm text-slate-500">{subtitle}</p>{children}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

const Divider = () => <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200 dark:bg-white/10" />or<span className="h-px flex-1 bg-slate-200 dark:bg-white/10" /></div>;

function PasswordInput({ value, onChange, placeholder = 'Password', autoComplete }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return <div className="relative"><input className="input pr-10" type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} required />
    <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Toggle password visibility">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>;
}

function useRedirect() {
  const nav = useNavigate(); const loc = useLocation() as { state?: { from?: string } };
  return (u: User) => nav(u.role === 'ADMIN' && loc.state?.from?.startsWith('/admin') ? loc.state.from : u.role === 'ADMIN' && !loc.state?.from ? '/admin' : loc.state?.from || '/dashboard', { replace: true });
}

export function Login() {
  const { user, setSession } = useAuth(); const go = useRedirect();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [unverified, setUnverified] = useState(false);
  if (user) return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/dashboard'} replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setUnverified(false);
    try { const r = await api<{ user: User; csrfToken: string }>('/auth/login', { method: 'POST', body: { email, password } }); setSession(r); toast.success(`Welcome back, ${r.user.name.split(' ')[0]}!`); go(r.user); }
    catch (er) { const m = errMsg(er); if (/verify/i.test(m)) setUnverified(true); toast.error(m); } finally { setBusy(false); }
  };
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue your reading journey.">
      <GoogleButton onDone={go} /><Divider />
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></div>
        <div><div className="flex justify-between"><label className="label">Password</label><Link to="/forgot-password" className="text-xs font-semibold text-royal-600">Forgot password?</Link></div><PasswordInput value={password} onChange={setPassword} autoComplete="current-password" /></div>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Sign in</button>
      </form>
      {unverified && <button className="mt-3 w-full text-sm font-semibold text-royal-600" onClick={() => api('/auth/resend-verification', { method: 'POST', body: { email } }).then(() => toast.success('Verification email sent')).catch((e) => toast.error(errMsg(e)))}>Resend verification email</button>}
      <p className="mt-6 text-center text-sm text-slate-500">New here? <Link to="/register" className="font-semibold text-royal-600">Create an account</Link></p>
      <p className="mt-2 text-center text-xs text-slate-400">Library staff? <Link to="/admin/login" className="underline">Admin portal</Link></p>
    </AuthShell>
  );
}

export function Register() {
  const { user } = useAuth(); const go = useRedirect();
  const [f, setF] = useState({ name: '', email: '', password: '' }); const [busy, setBusy] = useState(false); const [done, setDone] = useState('');
  if (user) return <Navigate to="/dashboard" replace />;
  const rules = [['8+ characters', f.password.length >= 8], ['Upper & lower case', /[a-z]/.test(f.password) && /[A-Z]/.test(f.password)], ['A number', /\d/.test(f.password)]] as const;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { const r = await api<any>('/auth/register', { method: 'POST', body: f }); if (r.needsVerification) setDone(r.message); else { toast.success('Account created!'); window.location.assign('/dashboard'); } }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  if (done) return <AuthShell title="Check your inbox" subtitle="One last step."><div className="card p-6 text-center"><MailCheck className="mx-auto h-10 w-10 text-royal-500" /><p className="mt-3 text-sm">{done}</p><Link to="/login" className="btn-primary mt-5">Back to sign in</Link></div></AuthShell>;
  return (
    <AuthShell title="Join the community" subtitle="Create your free member account.">
      <GoogleButton text="signup_with" onDone={go} /><Divider />
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Full name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Aarav Sharma" autoComplete="name" required minLength={2} /></div>
        <div><label className="label">Email</label><input className="input" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@example.com" autoComplete="email" required /></div>
        <div><label className="label">Password</label><PasswordInput value={f.password} onChange={(v) => setF({ ...f, password: v })} autoComplete="new-password" />
          <div className="mt-2 flex flex-wrap gap-3 text-xs">{rules.map(([t, ok]) => <span key={t} className={`flex items-center gap-1 ${ok ? 'text-emerald-600' : 'text-slate-400'}`}><CheckCircle2 className="h-3.5 w-3.5" />{t}</span>)}</div></div>
        <button className="btn-primary w-full" disabled={busy || !rules.every((r) => r[1])}>{busy && <Spinner />}Create account</button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already a member? <Link to="/login" className="font-semibold text-royal-600">Sign in</Link></p>
    </AuthShell>
  );
}

export function AdminLogin() {
  const { user, setSession, logout } = useAuth(); const go = useRedirect();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false);
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try { const r = await api<{ user: User; csrfToken: string }>('/auth/admin/login', { method: 'POST', body: { email, password } }); setSession(r); go(r.user); }
    catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); }
  };
  return (
    <AuthShell admin title="Administrator sign-in" subtitle="Approved library staff only. All activity is audited.">
      {user && <div className="mb-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">You are signed in as a member. <button className="font-semibold underline" onClick={logout}>Sign out</button> to use an admin account.</div>}
      <GoogleButton admin onDone={go} /><Divider />
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label">Admin email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required /></div>
        <div><label className="label">Password</label><PasswordInput value={password} onChange={setPassword} autoComplete="current-password" /></div>
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Sign in to admin portal</button>
      </form>
      <p className="mt-6 text-center text-xs text-slate-400"><Link to="/" className="underline">← Back to website</Link></p>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [busy, setBusy] = useState(false); const [sent, setSent] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await api('/auth/forgot-password', { method: 'POST', body: { email } }); setSent(true); } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); } };
  return (
    <AuthShell title="Forgot password?" subtitle="We'll email you a link to reset it.">
      {sent ? <div className="card p-6 text-center text-sm"><MailCheck className="mx-auto mb-3 h-10 w-10 text-royal-500" />If an account exists for <b>{email}</b>, a reset link is on its way. It expires in one hour.</div> :
        <form onSubmit={submit} className="space-y-4"><div><label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div><button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Send reset link</button></form>}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-semibold text-royal-600">Back to sign in</Link></p>
    </AuthShell>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { await api('/auth/reset-password', { method: 'POST', body: { token: sp.get('token') || '', password } }); toast.success('Password updated. Please sign in.'); nav('/login'); } catch (er) { toast.error(errMsg(er)); } finally { setBusy(false); } };
  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password (8+ chars, upper, lower, number).">
      <form onSubmit={submit} className="space-y-4"><PasswordInput value={password} onChange={setPassword} placeholder="New password" autoComplete="new-password" /><button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />}Update password</button></form>
    </AuthShell>
  );
}

export function VerifyEmail() {
  const [sp] = useSearchParams(); const { setSession } = useAuth(); const nav = useNavigate(); const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading'); const [msg, setMsg] = useState('');
  useEffect(() => {
    api<{ user: User; csrfToken: string }>('/auth/verify-email', { method: 'POST', body: { token: sp.get('token') || '' } })
      .then((r) => { setSession(r); setState('ok'); setTimeout(() => nav('/dashboard'), 1500); }).catch((e) => { setMsg(errMsg(e)); setState('error'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <AuthShell title="Email verification" subtitle="">
      <div className="card p-8 text-center">{state === 'loading' && <Spinner className="mx-auto h-6 w-6" />}{state === 'ok' && <><CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" /><p className="mt-3 font-semibold">Email verified! Redirecting…</p></>}{state === 'error' && <><p className="text-rose-600">{msg}</p><Link to="/login" className="btn-primary mt-4">Go to sign in</Link></>}</div>
    </AuthShell>
  );
}
