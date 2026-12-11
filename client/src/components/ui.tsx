import { ReactNode, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Inbox, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { cx, STATUS_STYLE } from '../lib/utils';

export const Spinner = ({ className = '' }: { className?: string }) => <Loader2 className={cx('h-4 w-4 animate-spin', className)} />;

export const Skeleton = ({ className = '' }: { className?: string }) => <div className={cx('skeleton h-4', className)} aria-hidden />;

export function CardSkeletons({ n = 4, h = 'h-64' }: { n?: number; h?: string }) {
  return <>{Array.from({ length: n }).map((_, i) => <div key={i} className={cx('skeleton', h)} />)}</>;
}

export function Badge({ status, children }: { status?: string; children?: ReactNode }) {
  const s = status || String(children);
  return <span className={cx('badge', STATUS_STYLE[s] || 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300')}>{children ?? s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}</span>;
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-white/15">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-royal-50 text-royal-500 dark:bg-royal-500/15">{icon || <Inbox className="h-7 w-7" />}</div>
      <h3 className="text-lg font-bold">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}</div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, icon, hint, tone = 'royal' }: { label: string; value: ReactNode; icon: ReactNode; hint?: string; tone?: 'royal' | 'turq' | 'amber' | 'rose' }) {
  const tones = { royal: 'bg-royal-50 text-royal-600 dark:bg-royal-500/15 dark:text-royal-300', turq: 'bg-turq-300/30 text-teal-700 dark:bg-turq-400/15 dark:text-turq-300', amber: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300', rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' };
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-xl', tones[tone])}>{icon}</div>
      <div className="min-w-0"><div className="text-2xl font-extrabold leading-none">{value}</div><div className="mt-1 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>{hint && <div className="text-[11px] text-slate-400">{hint}</div>}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', h); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = ''; };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ y: 20, scale: .97 }} animate={{ y: 0, scale: 1 }} exit={{ y: 10, opacity: 0 }}
            className={cx('card relative max-h-[90vh] w-full overflow-y-auto p-6', wide ? 'max-w-2xl' : 'max-w-md')}>
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{title}</h2><button onClick={onClose} className="btn-ghost btn-sm" aria-label="Close"><X className="h-4 w-4" /></button></div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel, children }: { open: boolean; title: string; message: string; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void; children?: ReactNode }) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
      {children && <div className="mt-4">{children}</div>}
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={busy}>{busy && <Spinner />}{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-center gap-3 text-sm">
      <button className="btn-secondary btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="h-4 w-4" />Prev</button>
      <span className="text-slate-500">Page {page} of {pages}</span>
      <button className="btn-secondary btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next<ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <div><label className="label">{label}</label>{children}{hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}</div>;
}

export function ProgressBar({ value, tone = 'royal' }: { value: number; tone?: 'royal' | 'turq' }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cx('h-full rounded-full', tone === 'royal' ? 'bg-gradient-to-r from-royal-500 to-royal-400' : 'bg-gradient-to-r from-turq-500 to-turq-300')} initial={{ width: 0 }} animate={{ width: `${Math.min(100, value)}%` }} transition={{ duration: .8 }} />
    </div>
  );
}

export function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const initials = name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return src ? <img src={src} alt="" referrerPolicy="no-referrer" style={{ width: size, height: size }} className="rounded-full object-cover" />
    : <div style={{ width: size, height: size }} className="grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-royal-500 to-navy-600 text-xs font-bold text-white">{initials}</div>;
}
