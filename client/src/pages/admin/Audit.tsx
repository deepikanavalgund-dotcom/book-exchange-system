import { useState } from 'react';
import { useFetch } from '../../lib/hooks';
import { CardSkeletons, EmptyState, PageHeader, Pagination } from '../../components/ui';
import { fmtDateTime } from '../../lib/utils';

export default function Audit() {
  const [page, setPage] = useState(1);
  const { data, loading } = useFetch<{ items: any[]; pages: number; total: number }>('/admin/audit', { page, limit: 25 });
  return (
    <div>
      <PageHeader title="Audit log" subtitle="Every important administrative action is recorded with who did it and when." />
      {loading && !data ? <CardSkeletons n={5} h="h-12" /> : !data?.items.length ? <EmptyState title="No activity recorded yet" /> : <div className="table-wrap card"><table><thead><tr><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>{data.items.map((l) => (
        <tr key={l.id}><td className="whitespace-nowrap">{fmtDateTime(l.createdAt)}</td><td>{l.actor?.name || 'deleted user'}<div className="text-xs text-slate-500">{l.actor?.email}</div></td><td><span className="badge bg-royal-100 text-royal-700 dark:bg-royal-500/20 dark:text-royal-300">{l.action}</span></td><td className="text-xs">{l.entity}<div className="font-mono text-slate-400">{l.entityId?.slice(0, 10)}</div></td><td className="max-w-xs truncate font-mono text-xs text-slate-500" title={l.meta ? JSON.stringify(l.meta) : ''}>{l.meta ? JSON.stringify(l.meta) : ''}</td></tr>))}</tbody></table></div>}
      <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />
    </div>
  );
}
