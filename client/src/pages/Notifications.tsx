import { Link } from 'react-router-dom';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, Check, Trash2 } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useFetch } from '../lib/hooks';
import { useNotifications } from '../context/NotificationContext';
import { EmptyState, PageHeader, Pagination, CardSkeletons } from '../components/ui';
import { cx, timeAgo } from '../lib/utils';

export default function Notifications() {
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useFetch<{ items: any[]; unread: number; pages: number }>('/notifications', { page, limit: 15 });
  const { refresh } = useNotifications();
  const act = async (fn: () => Promise<any>) => { try { await fn(); reload(); refresh(); } catch (e) { toast.error(errMsg(e)); } };
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" subtitle={data ? `${data.unread} unread` : ''} action={<button className="btn-secondary btn-sm" onClick={() => act(() => api('/notifications/read-all', { method: 'POST' }))}><Check className="h-4 w-4" />Mark all read</button>} />
      {loading ? <CardSkeletons n={4} h="h-20" /> : data?.items.length ? <><div className="space-y-2">{data.items.map((n) => (
        <div key={n.id} className={cx('card flex items-start gap-3 p-4', !n.read && '!border-royal-300 bg-royal-50/50 dark:bg-royal-500/10')}>
          <span className={cx('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', n.read ? 'bg-slate-300' : 'bg-royal-500')} />
          <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><h3 className="text-sm font-bold">{n.title}</h3><span className="shrink-0 text-xs text-slate-400">{timeAgo(n.createdAt)}</span></div><p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
            <div className="mt-2 flex gap-2">{n.link && <Link to={n.link} onClick={() => !n.read && api(`/notifications/${n.id}/read`, { method: 'POST' }).then(refresh)} className="btn-secondary btn-sm">View</Link>}{!n.read && <button className="btn-ghost btn-sm" onClick={() => act(() => api(`/notifications/${n.id}/read`, { method: 'POST' }))}>Mark read</button>}<button className="btn-ghost btn-sm text-rose-600" aria-label="Delete" onClick={() => act(() => api(`/notifications/${n.id}`, { method: 'DELETE' }))}><Trash2 className="h-3.5 w-3.5" /></button></div></div></div>))}</div><Pagination page={page} pages={data.pages} onChange={setPage} /></>
        : <EmptyState icon={<Bell className="h-7 w-7" />} title="You're all caught up" text="Approvals, due dates and exchange updates will appear here in real time." />}
    </div>
  );
}
