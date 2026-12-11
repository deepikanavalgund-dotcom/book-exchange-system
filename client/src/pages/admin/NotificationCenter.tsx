import { useState } from 'react';
import { Mail } from 'lucide-react';
import Notifications from '../Notifications';
import { useFetch } from '../../lib/hooks';
import { EmptyState, PageHeader } from '../../components/ui';
import { cx, fmtDateTime } from '../../lib/utils';

/** Admin notification center: system alerts (new donations, requests, overdue) + messages from the Contact page. */
export default function NotificationCenter() {
  const [tab, setTab] = useState<'alerts' | 'messages'>('alerts');
  const msgs = useFetch<any[]>(tab === 'messages' ? '/admin/messages' : null);
  return (
    <div>
      <div className="mb-5 inline-flex rounded-xl bg-white p-1 shadow-soft dark:bg-navy-900">{([['alerts', 'Alerts'], ['messages', 'Contact messages']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={cx('rounded-lg px-4 py-2 text-sm font-semibold transition', tab === k ? 'bg-royal-500 text-white' : 'text-slate-500')}>{l}</button>)}</div>
      {tab === 'alerts' ? <Notifications /> : <div className="mx-auto max-w-3xl"><PageHeader title="Contact messages" subtitle="Submitted through the public Contact page." />
        {!msgs.data?.length ? <EmptyState icon={<Mail className="h-7 w-7" />} title="No messages yet" /> : <div className="space-y-3">{msgs.data.map((m) => <div key={m.id} className="card p-4"><div className="flex flex-wrap justify-between gap-2"><div><b>{m.name}</b> <a className="text-sm text-royal-600" href={`mailto:${m.email}`}>{m.email}</a></div><span className="text-xs text-slate-400">{fmtDateTime(m.createdAt)}</span></div>{m.subject && <div className="mt-1 text-sm font-semibold">{m.subject}</div>}<p className="mt-1 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">{m.message}</p></div>)}</div>}</div>}
    </div>
  );
}
