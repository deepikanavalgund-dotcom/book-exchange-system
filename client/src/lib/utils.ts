export const fmtDate = (d?: string | Date | null) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d?: string | Date | null) => (d ? new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const daysUntil = (d: string | Date) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
export const timeAgo = (d: string | Date) => {
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)}m ago`; if (s < 86400) return `${Math.floor(s / 3600)}h ago`; return `${Math.floor(s / 86400)}d ago`;
};
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const STATUS_STYLE: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  APPROVED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  ACCEPTED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  RECEIVED: 'bg-turq-300/40 text-teal-800 dark:bg-turq-400/20 dark:text-turq-300',
  COMPLETED: 'bg-turq-300/40 text-teal-800 dark:bg-turq-400/20 dark:text-turq-300',
  RETURNED: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
  ACTIVE: 'bg-royal-100 text-royal-700 dark:bg-royal-500/20 dark:text-royal-300',
  RETURN_REQUESTED: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  REJECTED: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  OVERDUE: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  CANCELLED: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400',
  AVAILABLE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  RESERVED: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  EXCHANGED: 'bg-turq-300/40 text-teal-800 dark:bg-turq-400/20 dark:text-turq-300',
  WITHDRAWN: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-400',
};
export const CONDITIONS = ['New', 'Like New', 'Good', 'Fair', 'Worn'];
