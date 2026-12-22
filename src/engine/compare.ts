import { calculate, type ProcessResult } from './calc';
import { financeCalc, pctChange, type FinanceResult } from './finance';
import type { Process, ScenarioDef } from './types';

export interface CompareRow {
  key: string;
  label: string;
  kind: 'count' | 'time' | 'hours' | 'money';
  current: number | null;
  proposed: number | null;
  abs: number | null;
  pct: number | null;
}

const v = (r: ProcessResult, f: (e: NonNullable<ProcessResult['expected']>) => number, needCost = false) =>
  r.expected && (!needCost || r.costComplete) ? f(r.expected) : null;

export function compareRows(a: ProcessResult, b: ProcessResult): CompareRow[] {
  const rows: Omit<CompareRow, 'abs' | 'pct'>[] = [
    { key: 'steps', label: 'Number of steps', kind: 'count', current: a.structure.steps, proposed: b.structure.steps },
    { key: 'active', label: 'Active processing time', kind: 'time', current: v(a, (e) => e.active), proposed: v(b, (e) => e.active) },
    { key: 'waiting', label: 'Waiting time', kind: 'time', current: v(a, (e) => e.waiting), proposed: v(b, (e) => e.waiting) },
    { key: 'cycle', label: 'Estimated cycle time', kind: 'time', current: v(a, (e) => e.elapsed), proposed: v(b, (e) => e.elapsed) },
    { key: 'labour', label: 'Labour hours per request', kind: 'hours', current: v(a, (e) => e.labourMin / 60), proposed: v(b, (e) => e.labourMin / 60) },
    { key: 'mlabour', label: 'Monthly labour effort', kind: 'hours', current: a.monthly.labourHours, proposed: b.monthly.labourHours },
    { key: 'cost', label: 'Cost per request', kind: 'money', current: v(a, (e) => e.labourCost + e.otherCost, true), proposed: v(b, (e) => e.labourCost + e.otherCost, true) },
    { key: 'mcost', label: 'Monthly operating cost', kind: 'money', current: a.monthly.cost, proposed: b.monthly.cost },
    {
      key: 'acost',
      label: 'Annual operating cost',
      kind: 'money',
      current: a.monthly.cost === null ? null : a.monthly.cost * a.periodMonths,
      proposed: b.monthly.cost === null ? null : b.monthly.cost * b.periodMonths,
    },
    { key: 'handoffs', label: 'Departmental handoffs', kind: 'count', current: a.structure.handoffs, proposed: b.structure.handoffs },
    { key: 'manual', label: 'Manual activities', kind: 'count', current: a.structure.manual, proposed: b.structure.manual },
    { key: 'approvals', label: 'Approval points', kind: 'count', current: a.structure.approvals, proposed: b.structure.approvals },
  ];
  return rows.map((r) => ({
    ...r,
    abs: r.current === null || r.proposed === null ? null : r.proposed - r.current,
    pct: pctChange(r.current, r.proposed),
  }));
}

/** Apply scenario adjustments to a copy of a process. Proposed-only adjustments are skipped for the current process. */
export function applyScenario(p: Process, s: ScenarioDef, which: 'current' | 'proposed'): Process {
  const k = (pct: number) => 1 + pct / 100;
  return {
    ...p,
    settings: { ...p.settings, monthlyVolume: s.volume ?? p.settings.monthlyVolume, defaultHourlyRate: p.settings.defaultHourlyRate === null ? null : p.settings.defaultHourlyRate * k(s.labourRateChange) },
    departments: p.departments.map((d) => ({ ...d, hourlyRate: d.hourlyRate === null ? null : d.hourlyRate * k(s.labourRateChange) })),
    nodes: p.nodes.map((n) => ({
      ...n,
      hourlyRate: n.hourlyRate === null ? null : n.hourlyRate * k(s.labourRateChange),
      ...(which === 'proposed'
        ? {
            active: { ...n.active, value: n.active.value === null ? null : Math.max(0, n.active.value * k(s.processingTimeChange)) },
            waiting: { ...n.waiting, value: n.waiting.value === null ? null : Math.max(0, n.waiting.value * k(s.waitingTimeChange)) },
            reworkProbability:
              n.reworkProbability === null && s.reworkChange === 0
                ? n.reworkProbability
                : Math.min(100, Math.max(0, (n.reworkProbability ?? 0) + s.reworkChange)),
          }
        : {}),
    })),
  };
}

export interface Economics {
  ready: boolean;
  reason?: string;
  volume: number | null;
  currentLabourHrsTxn: number | null;
  proposedLabourHrsTxn: number | null;
  releasedHoursMonthly: number | null;
  releasedHoursAnnual: number | null;
  grossLabourValueMonthly: number | null;
  realization: number | null;
  realizableMonthly: number | null;
  otherBenefits: number;
  directCostChangeMonthly: number | null;
  recurringMonthly: number;
  oneTime: number;
  fin: FinanceResult | null;
}

/**
 * Operational economics of moving from current to proposed.
 * adoption (0–100) blends the per-request labour figures: 100 = full modelled improvement.
 */
export function economics(
  cur: ProcessResult,
  prop: ProcessResult,
  o: { volume: number | null; realization: number | null; otherBenefits: number; recurringMonthly: number; oneTime: number; adoption?: number },
): Economics {
  const base: Economics = {
    ready: false,
    volume: o.volume,
    currentLabourHrsTxn: null,
    proposedLabourHrsTxn: null,
    releasedHoursMonthly: null,
    releasedHoursAnnual: null,
    grossLabourValueMonthly: null,
    realization: o.realization,
    realizableMonthly: null,
    otherBenefits: o.otherBenefits,
    directCostChangeMonthly: null,
    recurringMonthly: o.recurringMonthly,
    oneTime: o.oneTime,
    fin: null,
  };
  if (!cur.expected || !prop.expected) return { ...base, reason: 'Branch probabilities are incomplete in one of the processes.' };
  if (!cur.costComplete || !prop.costComplete) return { ...base, reason: 'Some steps are missing the time or labour cost needed for a complete estimate.' };
  if (o.volume === null) return { ...base, reason: 'Enter an expected monthly volume.' };
  const a = (o.adoption ?? 100) / 100;
  const cH = cur.expected.labourMin / 60;
  const pH = cH + a * (prop.expected.labourMin / 60 - cH);
  const cC = cur.expected.labourCost;
  const pC = cC + a * (prop.expected.labourCost - cC);
  const dDirect = (cur.expected.otherCost - (cur.expected.otherCost + a * (prop.expected.otherCost - cur.expected.otherCost))) * o.volume;
  const released = (cH - pH) * o.volume;
  const gross = (cC - pC) * o.volume;
  const res: Economics = {
    ...base,
    currentLabourHrsTxn: cH,
    proposedLabourHrsTxn: pH,
    releasedHoursMonthly: released,
    releasedHoursAnnual: released * 12,
    grossLabourValueMonthly: gross,
    directCostChangeMonthly: dDirect,
  };
  if (o.realization === null) return { ...res, reason: 'Enter the share of labour value you expect to become actual cash savings.' };
  const realizable = gross * (o.realization / 100);
  res.realizableMonthly = realizable;
  res.fin = financeCalc({
    oneTime: o.oneTime,
    realizableMonthlySavings: realizable,
    otherMonthlyBenefits: o.otherBenefits + dDirect,
    recurringMonthly: o.recurringMonthly,
  });
  res.ready = true;
  return res;
}

export const calcScenario = (cur: Process, prop: Process, s: ScenarioDef) => {
  const c = calculate(applyScenario(cur, s, 'current'));
  const p = calculate(applyScenario(prop, s, 'proposed'));
  return { c, p };
};
