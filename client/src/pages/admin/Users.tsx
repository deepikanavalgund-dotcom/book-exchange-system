import { useState } from 'react';
import toast from 'react-hot-toast';
import { Search, Shield, UserCheck, UserX } from 'lucide-react';
import { api, errMsg } from '../../lib/api';
import { useDebounced, useFetch } from '../../lib/hooks';
import { Avatar, Badge, ConfirmDialog, EmptyState, Modal, PageHeader, Pagination, CardSkeletons } from '../../components/ui';
import { fmtDate } from '../../lib/utils';
import { useAuth } from '../../context/AuthContext';

export default function Users() {
  const { user: me } = useAuth();
  const [q, setQ] = useState(''); const [page, setPage] = useState(1); const dq = useDebounced(q);
  const { data, loading, reload } = useFetch<{ items: any[]; pages: number; total: number }>('/admin/users', { q: dq, page, limit: 15 });
  const [view, setView] = useState<string | null>(null); const detail = useFetch<any>(view ? `/admin/users/${view}` : null);
  const [confirm, setConfirm] = useState<{ u: any; change: any; text: string } | null>(null); const [busy, setBusy] = useState(false);
  const apply = async () => { if (!confirm) return; setBusy(true); try { await api(`/admin/users/${confirm.u.id}`, { method: 'PATCH', body: confirm.change }); toast.success('User updated'); reload(); detail.reload(); setConfirm(null); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); } };
  return (
    <div>
      <PageHeader title="Users" subtitle={data ? `${data.total} registered accounts` : ''} />
      <div className="relative mb-4 max-w-sm"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      {loading && !data ? <CardSkeletons n={5} h="h-14" /> : !data?.items.length ? <EmptyState title="No users found" /> : <div className="table-wrap card"><table><thead><tr><th>User</th><th>Role</th><th>Status</th><th>Joined</th><th>Last login</th><th /></tr></thead><tbody>{data.items.map((u) => (
        <tr key={u.id}><td><div className="flex items-center gap-3"><Avatar name={u.name} src={u.avatarUrl} /><div><div className="font-semibold">{u.name}</div><div className="text-xs text-slate-500">{u.email}</div></div></div></td>
          <td><Badge status={u.role === 'ADMIN' ? 'ACTIVE' : 'RETURNED'}>{u.role === 'ADMIN' ? 'Admin' : 'Member'}</Badge></td><td><Badge status={u.isActive ? 'APPROVED' : 'REJECTED'}>{u.isActive ? 'Active' : 'Deactivated'}</Badge>{!u.emailVerified && <span className="ml-1 text-xs text-amber-600">unverified</span>}</td>
          <td>{fmtDate(u.createdAt)}</td><td>{fmtDate(u.lastLoginAt)}</td>
          <td><div className="flex justify-end gap-1.5"><button className="btn-secondary btn-sm" onClick={() => setView(u.id)}>Profile</button>
            {u.id !== me?.id && <><button className="btn-secondary btn-sm" onClick={() => setConfirm({ u, change: { isActive: !u.isActive }, text: u.isActive ? `Deactivate ${u.name}? They will be signed out and unable to log in.` : `Re-activate ${u.name}?` })}>{u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}{u.isActive ? 'Deactivate' : 'Activate'}</button>
              <button className="btn-secondary btn-sm" onClick={() => setConfirm({ u, change: { role: u.role === 'ADMIN' ? 'USER' : 'ADMIN' }, text: u.role === 'ADMIN' ? `Remove administrator access from ${u.name}?` : `Grant ${u.name} FULL administrator access? They will be able to manage users, books and requests.` })}><Shield className="h-3.5 w-3.5" />{u.role === 'ADMIN' ? 'Revoke admin' : 'Make admin'}</button></>}</div></td></tr>))}</tbody></table></div>}
      <Pagination page={page} pages={data?.pages || 1} onChange={setPage} />

      <Modal open={!!view} onClose={() => setView(null)} title="Member profile" wide>
        {detail.loading || !detail.data ? <CardSkeletons n={2} h="h-20" /> : <div className="space-y-4 text-sm">
          <div className="flex items-center gap-4"><Avatar name={detail.data.name} src={detail.data.avatarUrl} size={56} /><div><div className="text-lg font-bold">{detail.data.name}</div><div className="text-slate-500">{detail.data.email}</div></div></div>
          <dl className="grid grid-cols-2 gap-3"><div><dt className="label">Institution</dt><dd>{detail.data.institution || '—'}</dd></div><div><dt className="label">Student / member ID</dt><dd>{detail.data.studentId || '—'}</dd></div><div><dt className="label">Joined</dt><dd>{fmtDate(detail.data.createdAt)}</dd></div><div><dt className="label">Email verified</dt><dd>{detail.data.emailVerified ? 'Yes' : 'No'}</dd></div></dl>
          {detail.data.bio && <p className="rounded-xl bg-lavender-100/60 p-3 dark:bg-white/5">{detail.data.bio}</p>}
          <div><div className="label">Recent loans</div>{detail.data.loans.length ? <ul className="space-y-1">{detail.data.loans.map((l: any) => <li key={l.id} className="flex justify-between"><span>{l.book.title}</span><Badge status={l.status} /></li>)}</ul> : <p className="text-slate-500">No loans yet.</p>}</div>
        </div>}
      </Modal>
      <ConfirmDialog open={!!confirm} title="Confirm change" message={confirm?.text || ''} busy={busy} danger={!!confirm && (confirm.change.isActive === false || confirm.change.role === 'ADMIN')} confirmLabel="Confirm" onCancel={() => setConfirm(null)} onConfirm={apply} />
    </div>
  );
}
