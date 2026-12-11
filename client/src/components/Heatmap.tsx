import { cx } from '../lib/utils';

export interface DayActivity { day: string; minutes: number; pages?: number; tasks?: number }

const level = (m: number) => (m <= 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
const LEVELS = [
  'bg-slate-100 dark:bg-white/5',
  'bg-royal-200 dark:bg-royal-900',
  'bg-royal-300 dark:bg-royal-700',
  'bg-royal-500 dark:bg-royal-500',
  'bg-royal-700 dark:bg-royal-300',
];
const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

/** GitHub-style contribution graph: 53 week columns ending on `today`, coloured by minutes studied. */
export function Heatmap({ data, today, weeks = 53 }: { data: DayActivity[]; today: string; weeks?: number }) {
  const map = new Map(data.map((d) => [d.day, d]));
  const end = new Date(today + 'T00:00:00Z');
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - (weeks * 7 - 1) - end.getUTCDay());
  const cols: { day: string; future: boolean }[][] = [];
  const cur = new Date(start);
  while (cur <= end) {
    const col: { day: string; future: boolean }[] = [];
    for (let i = 0; i < 7; i++) { col.push({ day: iso(cur), future: cur > end }); cur.setUTCDate(cur.getUTCDate() + 1); }
    cols.push(col);
  }
  const monthLabels = cols.map((c, i) => { const m = new Date(c[0].day + 'T00:00:00Z'); return i === 0 || m.getUTCDate() <= 7 ? m.toLocaleString(undefined, { month: 'short', timeZone: 'UTC' }) : ''; });
  return (
    <div className="overflow-x-auto pb-2">
      <div className="inline-block min-w-max">
        <div className="mb-1 flex gap-[3px] pl-0 text-[10px] text-slate-400">{monthLabels.map((l, i) => <div key={i} className="w-3">{l}</div>)}</div>
        <div className="flex gap-[3px]" role="img" aria-label="Study activity heatmap for the last year">
          {cols.map((c, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {c.map((d) => {
                const a = map.get(d.day);
                const m = a?.minutes || 0;
                return <div key={d.day} title={d.future ? '' : `${d.day}: ${m} min studied${a?.pages ? `, ${a.pages} pages` : ''}`} className={cx('h-3 w-3 rounded-[3px]', d.future ? 'opacity-0' : LEVELS[level(m + (a?.pages ? 10 : 0) + (a?.tasks ? 10 : 0))])} />;
              })}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-slate-400">Less {LEVELS.map((l, i) => <span key={i} className={cx('h-3 w-3 rounded-[3px]', l)} />)} More</div>
      </div>
    </div>
  );
}

/** Month calendar showing which days had activity. */
export function MonthCalendar({ data, today }: { data: DayActivity[]; today: string }) {
  const map = new Map(data.map((d) => [d.day, d]));
  const t = new Date(today + 'T00:00:00Z');
  const y = t.getUTCFullYear(), mo = t.getUTCMonth();
  const first = new Date(Date.UTC(y, mo, 1)); const days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(first.getUTCDay()).fill(null), ...Array.from({ length: days }, (_, i) => iso(new Date(Date.UTC(y, mo, i + 1))))];
  return (
    <div>
      <div className="mb-3 text-sm font-bold">{t.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i} className="font-semibold text-slate-400">{d}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const a = map.get(d); const l = level((a?.minutes || 0) + (a?.pages ? 10 : 0) + (a?.tasks ? 10 : 0));
          return <div key={d} title={`${d}: ${a?.minutes || 0} min`} className={cx('grid aspect-square place-items-center rounded-lg text-[11px] font-semibold', LEVELS[l], l >= 3 && 'text-white', d === today && 'ring-2 ring-turq-400')}>{Number(d.slice(8))}</div>;
        })}
      </div>
    </div>
  );
}
