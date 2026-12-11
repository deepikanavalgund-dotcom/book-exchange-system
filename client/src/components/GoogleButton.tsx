import { GoogleLogin } from '@react-oauth/google';
import toast from 'react-hot-toast';
import { api, errMsg } from '../lib/api';
import { useAuth, User } from '../context/AuthContext';

export const GOOGLE_ENABLED = !!import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Google Identity Services button. The ID token is verified on the server (audience-checked) - never trusted client-side. */
export function GoogleButton({ admin, onDone, text = 'signin_with' }: { admin?: boolean; onDone: (u: User) => void; text?: 'signin_with' | 'signup_with' | 'continue_with' }) {
  const { setSession } = useAuth();
  if (!GOOGLE_ENABLED) {
    return <button type="button" disabled className="btn-secondary w-full" title="Set VITE_GOOGLE_CLIENT_ID to enable">Google sign-in not configured</button>;
  }
  return (
    <div className="flex justify-center">
      <GoogleLogin text={text} shape="pill" width="320"
        onSuccess={async (r) => {
          try { const res = await api<{ user: User; csrfToken: string }>(admin ? '/auth/admin/google' : '/auth/google', { method: 'POST', body: { credential: r.credential } }); setSession(res); onDone(res.user); }
          catch (e) { toast.error(errMsg(e)); }
        }}
        onError={() => toast.error('Google sign-in was cancelled or failed')} />
    </div>
  );
}
