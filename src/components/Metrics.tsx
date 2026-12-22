import type { M } from '../engine/calc';
import type { Process } from '../engine/types';
import { fmtDuration, fmtHours, fmtMoney, fmtPct } from '../engine/units';
import type { Analysis } from '../useAnalysis';

export type MetricKey = 'cycle' | 'active' | 'waiting' | 'labour' | 'cost' | 'mlabour' | 'mcost' | 'acost' | 'waitShare';

export interface MetricView {
  text: string;
  note?: string;
  state: 'ok' | 'range' | 'partial' | 'none';
}

const pick: Record<string, (m: M) => number> = {
  cycle: (m) => m.elapsed,
  active: (m) => m.active,
  waiting: (m) => m.waiting,
  labour: (m) => m.labourMin / 60,
  cost: (m) => m.labourCost + m.otherCost,
};

export function metric(a: Analysis, p: Process, k: MetricKey): MetricView {
  const r = a.r;
  const hpd = p.settings.workingHoursPerDay;
  const time = k === 'cycle' || k === 'active' || k === 'waiting';
  const money = k === 'cost' || k === 'mcost' || k === 'acost';
  if (r.status === 'none') return { text: 'Not calculated', note: 'Add processing times', state: 'none' };
  const moneyDigits = k === 'cost' ? 2 : k === 'mcost' || k === 'acost' ? 0 : undefined;
  const fmt = (v: number) => (time ? fmtDuration(v, hpd) : k === 'labour' || k === 'mlabour' ? fmtHours(v) : fmtMoney(v, p.settings, moneyDigits));
  if (money && !r.costComplete) return { text: 'Not calculated', note: 'Missing inputs', state: 'partial' };
  if (k === 'waitShare') {
    if (!r.expected) {
      return { text: `${fmtPct((r.lo.waiting / Math.max(1, r.lo.elapsed)) * 100)}–${fmtPct((r.hi.waiting / Math.max(1, r.hi.elapsed)) * 100)}`, note: 'Range across paths', state: 'range' };
    }
    const v = r.expected.elapsed > 0 ? (r.expected.waiting / r.expected.elapsed) * 100 : null;
    return { text: fmtPct(v), note: r.timeComplete ? 'of cycle time is waiting' : 'Partial estimate', state: r.timeComplete ? 'ok' : 'partial' };
  }
  if (k === 'mlabour' || k === 'mcost' || k === 'acost') {
    if (r.volume === null) return { text: 'Not calculated', note: 'Enter monthly volume', state: 'none' };
    if (!r.expected) {
      const f = k === 'mlabour' ? pick.labour : pick.cost;
      const mult = r.volume * (k === 'acost' ? r.periodMonths : 1);
      return { text: `${fmt(f(r.lo) * mult)} – ${fmt(f(r.hi) * mult)}`, note: 'Range across paths', state: 'range' };
    }
    const v = k === 'mlabour' ? r.monthly.labourHours : k === 'mcost' ? r.monthly.cost : r.monthly.cost === null ? null : r.monthly.cost * r.periodMonths;
    if (v === null) return { text: 'Not calculated', note: 'Missing inputs', state: 'partial' };
    const partial = k === 'mlabour' && !r.costComplete;
    return { text: fmt(v), note: partial ? 'Partial estimate' : undefined, state: partial ? 'partial' : 'ok' };
  }
  const f = pick[k];
  if (!r.expected) return { text: `${fmt(f(r.lo))} – ${fmt(f(r.hi))}`, note: 'Range across paths', state: 'range' };
  const complete = time ? r.timeComplete : r.costComplete;
  return { text: fmt(f(r.expected)), note: complete ? undefined : 'Partial estimate', state: complete ? 'ok' : 'partial' };
}

export function StatusBadge({ a }: { a: Analysis }) {
  const s = a.r.status;
  const label = s === 'complete' ? 'Complete estimate' : s === 'partial' ? 'Partial estimate' : 'Not calculated';
  return <span className={`status s-${s}`}>{label}</span>;
}

export function Stat({ label, m, big }: { label: string; m: MetricView; big?: boolean }) {
  return (
    <div className={`stat${big ? ' big' : ''} st-${m.state}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-val num">{m.text}</span>
      {m.note && <span className="stat-note">{m.note}</span>}
    </div>
  );
}
