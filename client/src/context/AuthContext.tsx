import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { api, setCsrf } from '../lib/api';

export interface User { id: string; name: string; email: string; role: 'USER' | 'ADMIN'; avatarUrl?: string | null; bio?: string | null; institution?: string | null; studentId?: string | null; emailVerified: boolean; hasPassword: boolean; createdAt: string }
interface AuthState { user: User | null; loading: boolean; setSession: (r: { user: User; csrfToken?: string }) => void; setUser: (u: User) => void; logout: () => Promise<void> }
const Ctx = createContext<AuthState>(null as unknown as AuthState);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ user: User | null; csrfToken?: string }>('/auth/me')
      .then((r) => { if (r.csrfToken) setCsrf(r.csrfToken); setUserState(r.user); })
      .catch(() => setUserState(null))
      .finally(() => setLoading(false));
  }, []);

  const setSession = useCallback((r: { user: User; csrfToken?: string }) => { if (r.csrfToken) setCsrf(r.csrfToken); setUserState(r.user); }, []);
  const logout = useCallback(async () => { try { await api('/auth/logout', { method: 'POST' }); } finally { setCsrf(''); setUserState(null); } }, []);
  return <Ctx.Provider value={{ user, loading, setSession, setUser: setUserState, logout }}>{children}</Ctx.Provider>;
}
