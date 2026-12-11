import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { connectSocket, disconnectSocket } from '../lib/socket';
import { useAuth } from './AuthContext';

export interface Notif { id: string; type: string; title: string; message: string; link?: string | null; read: boolean; createdAt: string }
const Ctx = createContext<{ unread: number; latest: Notif[]; refresh: () => void; setUnread: (n: number) => void }>({ unread: 0, latest: [], refresh: () => {}, setUnread: () => {} });
export const useNotifications = () => useContext(Ctx);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  const [latest, setLatest] = useState<Notif[]>([]);

  const refresh = useCallback(() => {
    if (!user) return;
    api<{ items: Notif[]; unread: number }>('/notifications', { query: { limit: 6 } }).then((r) => { setLatest(r.items); setUnread(r.unread); }).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) { disconnectSocket(); setUnread(0); setLatest([]); return; }
    refresh();
    const s = connectSocket();
    const onNotif = (n: Notif) => { toast(n.title + ' — ' + n.message, { icon: '🔔', duration: 5000 }); setLatest((l) => [n, ...l].slice(0, 6)); setUnread((u) => u + 1); };
    s.on('notification', onNotif);
    const poll = setInterval(refresh, 60000); // near-real-time fallback if the socket is blocked
    return () => { s.off('notification', onNotif); clearInterval(poll); };
  }, [user, refresh]);

  return <Ctx.Provider value={{ unread, latest, refresh, setUnread }}>{children}</Ctx.Provider>;
}
