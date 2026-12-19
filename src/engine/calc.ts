import { analyseGraph, EXIT, type GraphInfo } from './graph';
import type { Process, ProcessEdge, ProcessNode } from './types';
import { toMinutes } from './units';

/** Metrics for one transaction (or one traversal of a sub-region). Times in minutes. */
export interface M {
  elapsed: number;
  active: number; // active time on the critical (elapsed-determining) path
  waiting: number; // waiting time on the critical path
  labourMin: number; // person-minutes, additive across parallel work
  labourCost: number;
  otherCost: number;
}
const Z = (): M => ({ elapsed: 0, active: 0, waiting: 0, labourMin: 0, labourCost: 0, otherCost: 0 });
const add = (a: M, b: M): M => ({
  elapsed: a.elapsed + b.elapsed,
  active: a.active + b.active,
  waiting: a.waiting + b.waiting,
  labourMin: a.labourMin + b.labourMin,
  labourCost: a.labourCost + b.labourCost,
  otherCost: a.otherCost + b.otherCost,
});
const scale = (a: M, k: number): M => ({
  elapsed: a.elapsed * k,
  active: a.active * k,
  waiting: a.waiting * k,
  labourMin: a.labourMin * k,
  labourCost: a.labourCost * k,
  otherCost: a.otherCost * k,
});
const KEYS: (keyof M)[] = ['elapsed', 'active', 'waiting', 'labourMin', 'labourCost', 'otherCost'];

/** Expected value (null when probabilities are unknown) plus the range across paths. */
interface R {
  exp: M | null;
  lo: M;
  hi: M;
}
const RZ = (): R => ({ exp: Z(), lo: Z(), hi: Z() });
const seq = (a: R, b: R): R => ({
  exp: a.exp && b.exp ? add(a.exp, b.exp) : null,
  lo: add(a.lo, b.lo),
  hi: add(a.hi, b.hi),
});

function pick(ms: M[], f: 'min' | 'max'): M {
  const out = Z();
  for (const k of KEYS) out[k] = Math[f](...ms.map((m) => m[k]));
  return out;
}

/** Parallel combination: elapsed = longest branch; labour and cost additive. */
function par(ms: M[]): M {
  let crit = ms[0];
  for (const m of ms) if (m.elapsed > crit.elapsed) crit = m;
  return {
    elapsed: crit.elapsed,
    active: crit.active,
    waiting: crit.waiting,
    labourMin: ms.reduce((s, m) => s + m.labourMin, 0),
    labourCost: ms.reduce((s, m) => s + m.labourCost, 0),
    otherCost: ms.reduce((s, m) => s + m.otherCost, 0),
  };
}

export type MissingField = 'active' | 'waiting' | 'employees' | 'rate' | 'reworkDuration';
export const MISSING_LABEL: Record<MissingField, string> = {
  active: 'active processing time',
  waiting: 'waiting time',
  employees: 'number of employees',
  rate: 'hourly labour cost',
  reworkDuration: 'rework duration',
};

export interface NodeContribution {
  nodeId: string;
  /** Expected executions per transaction; null if it depends on unknown branch probabilities. */
  weight: number | null;
  own: M; // per single execution
}

export interface CalcIssue {
  kind: 'loop' | 'unreachable' | 'probabilities';
  message: string;
  nodeIds: string[];
  edgeIds: string[];
}

export interface ProcessResult {
  /** Expected metrics per transaction, or null if branch probabilities are incomplete. */
  expected: M | null;
  lo: M;
  hi: M;
  missing: { nodeId: string; field: MissingField }[];
  timeComplete: boolean;
  costComplete: boolean;
  status: 'complete' | 'partial' | 'none';
  contributions: Map<string, NodeContribution>;
  issues: CalcIssue[];
  volume: number | null;
  periodMonths: number;
  /** Monthly figures based on expected (or null). */
  monthly: { labourHours: number | null; cost: number | null; labourCost: number | null } ;
  structure: {
    steps: number;
    manual: number;
    approvals: number;
    decisions: number;
    departments: number;
    handoffs: number;
    handoffEdges: string[];
    systems: string[];
  };
  graph: GraphInfo;
}

const TIME_REQUIRED: Record<string, { active: boolean; waiting: boolean }> = {
  activity: { active: true, waiting: true },
  approval: { active: true, waiting: true },
  document: { active: true, waiting: true },
  system: { active: true, waiting: true },
  waiting: { active: false, waiting: true },
  external: { active: false, waiting: true },
  decision: { active: false, waiting: false },
};

export function rateFor(p: Process, n: ProcessNode): number | null {
  if (n.hourlyRate !== null && n.hourlyRate !== undefined) return n.hourlyRate;
  const d = p.departments.find((x) => x.id === n.departmentId);
  if (d && d.hourlyRate !== null && d.hourlyRate !== undefined) return d.hourlyRate;
  return p.settings.defaultHourlyRate ?? null;
}

/** Metrics of a single node execution, recording missing inputs. */
export function nodeOwn(p: Process, n: ProcessNode, missing?: Set<string>): M {
  const hpd = p.settings.workingHoursPerDay;
  const req = TIME_REQUIRED[n.type];
  if (!req) return Z(); // start / end
  const miss = (f: MissingField) => missing?.add(`${n.id}|${f}`);
  let active = toMinutes(n.active, hpd);
  if (active === null) {
    if (req.active) miss('active');
    active = 0;
  }
  let waiting = toMinutes(n.waiting, hpd);
  if (waiting === null) {
    if (req.waiting) miss('waiting');
    waiting = 0;
  }
  let rework = 0;
  if (n.reworkProbability && n.reworkProbability > 0) {
    const rd = toMinutes(n.reworkDuration, hpd);
    if (rd === null) miss('reworkDuration');
    else rework = (n.reworkProbability / 100) * rd;
  }
  const activeEff = active + rework;
  let employees = n.employees;
  if (employees === null || employees === undefined) {
    if (activeEff > 0 && n.type !== 'external' && n.type !== 'system') miss('employees');
    employees = 0;
  }
  const labourMin = activeEff * employees + (n.occupiedWhileWaiting ? waiting * employees : 0);
  let labourCost = 0;
  if (labourMin > 0) {
    const rate = rateFor(p, n);
    if (rate === null) miss('rate');
    else labourCost = (labourMin / 60) * rate;
  }
  return {
    elapsed: activeEff + waiting,
    active: activeEff,
    waiting,
    labourMin,
    labourCost,
    otherCost: n.otherCost ?? 0,
  };
}

export function calculate(p: Process): ProcessResult {
  const g = analyseGraph(p);
  const missing = new Set<string>();
  const contributions = new Map<string, NodeContribution>();
  const issues: CalcIssue[] = [];
  const unsupportedLoops = new Set<string>();

  const own = (id: string, w: number | null): R => {
    const n = g.nodes.get(id)!;
    const m = nodeOwn(p, n, missing);
    const c = contributions.get(id);
    if (!c) contributions.set(id, { nodeId: id, weight: w, own: m });
    else c.weight = c.weight === null || w === null ? null : c.weight + w;
    return { exp: m, lo: m, hi: m };
  };

  let guard = 0;
  const evalFrom = (start: string, stops: Set<string>, w: number | null): R => {
    let acc = RZ();
    let cur: string | null = start;
    while (cur && !stops.has(cur) && cur !== EXIT) {
      if (++guard > 20000) break;
      const node: ProcessNode = g.nodes.get(cur)!;
      acc = seq(acc, own(cur, w));
      // Loop-back (rework) connections leaving this node
      const backs = g.backOut.get(cur) || [];
      let backPct = 0;
      for (const b of backs) {
        const pr = b.probability;
        const N = b.maxIterations;
        if (node.type !== 'decision' || pr === null || pr === undefined || !N || N < 1 || pr <= 0 || pr >= 100) {
          unsupportedLoops.add(b.id);
          continue;
        }
        backPct += pr;
        const pp = pr / 100;
        let E = 0;
        for (let k = 1; k <= N; k++) E += pp ** k;
        const body = evalFrom(b.target, new Set([...stops, cur]), w === null ? null : w * E);
        const tail = nodeOwn(p, node);
        const c = contributions.get(cur)!;
        if (c.weight !== null && w !== null) c.weight += w * E;
        const one: R = { exp: body.exp ? add(body.exp, tail) : null, lo: add(body.lo, tail), hi: add(body.hi, tail) };
        acc = seq(acc, { exp: one.exp ? scale(one.exp, E) : null, lo: Z(), hi: scale(one.hi, N) });
      }
      const outs: ProcessEdge[] = g.forwardOut.get(cur) || [];
      if (outs.length === 0) break;
      if (outs.length === 1) {
        cur = outs[0].target;
        continue;
      }
      const merge: string = g.ipdom.get(cur) || EXIT;
      const inner = new Set([...stops, merge]);
      if (node.type === 'decision') {
        const remaining = 100 - backPct;
        const probs = outs.map((e) => e.probability);
        const total = probs.reduce<number>((s, x) => s + (x ?? 0), 0);
        const complete = probs.every((x) => x !== null && x !== undefined && x >= 0) && Math.abs(total - remaining) < 0.01;
        const branches = outs.map((e) =>
          evalFrom(e.target, inner, complete && w !== null ? (w * (e.probability as number)) / remaining : null),
        );
        let exp: M | null = null;
        if (complete && branches.every((b) => b.exp)) {
          exp = Z();
          outs.forEach((e, i) => {
            exp = add(exp!, scale(branches[i].exp!, (e.probability as number) / remaining));
          });
        }
        if (!complete && !probs.every((x) => x === null || x === undefined)) {
          issues.push({
            kind: 'probabilities',
            message: `Branch probabilities at “${node.label}” do not total ${remaining}%. Results are shown as a range across paths.`,
            nodeIds: [cur],
            edgeIds: outs.map((e) => e.id),
          });
        } else if (!complete) {
          issues.push({
            kind: 'probabilities',
            message: `No branch probabilities at “${node.label}”. Results are shown as a range across paths.`,
            nodeIds: [cur],
            edgeIds: outs.map((e) => e.id),
          });
        }
        acc = seq(acc, { exp, lo: pick(branches.map((b) => b.lo), 'min'), hi: pick(branches.map((b) => b.hi), 'max') });
      } else {
        const branches = outs.map((e) => evalFrom(e.target, inner, w));
        const exp = branches.every((b) => b.exp) ? par(branches.map((b) => b.exp!)) : null;
        acc = seq(acc, { exp, lo: par(branches.map((b) => b.lo)), hi: par(branches.map((b) => b.hi)) });
      }
      cur = merge === EXIT ? null : merge;
    }
    return acc;
  };

  const start = g.starts[0];
  const total = start ? evalFrom(start.id, new Set(), 1) : RZ();

  if (unsupportedLoops.size) {
    issues.push({
      kind: 'loop',
      message:
        'A loop-back connection needs to leave a decision and have a probability (between 0% and 100%) and a maximum number of repeats. It has been excluded from the calculation.',
      nodeIds: [],
      edgeIds: [...unsupportedLoops],
    });
  }
  const unreachable = g.flowNodes.filter((n) => !g.reachable.has(n.id));
  if (start && unreachable.length) {
    issues.push({
      kind: 'unreachable',
      message: `${unreachable.length} step${unreachable.length > 1 ? 's are' : ' is'} not connected to the start and ${unreachable.length > 1 ? 'are' : 'is'} excluded from calculations.`,
      nodeIds: unreachable.map((n) => n.id),
      edgeIds: [],
    });
  }

  const missingList = [...missing].map((s) => {
    const [nodeId, field] = s.split('|');
    return { nodeId, field: field as MissingField };
  });
  const timeComplete = !missingList.some((m) => m.field === 'active' || m.field === 'waiting' || m.field === 'reworkDuration');
  const costComplete = timeComplete && !missingList.some((m) => m.field === 'employees' || m.field === 'rate');
  const anyTime = total.hi.elapsed > 0;
  const status: ProcessResult['status'] =
    !anyTime ? 'none' : missingList.length || unsupportedLoops.size || unreachable.length ? 'partial' : 'complete';

  // Structure
  const work = g.flowNodes.filter((n) => n.type !== 'start' && n.type !== 'end');
  const manualTypes = new Set(['activity', 'approval', 'document']);
  const deptIds = new Set(work.map((n) => n.departmentId).filter(Boolean) as string[]);
  const handoffEdges: string[] = [];
  for (const e of p.edges) {
    const a = g.nodes.get(e.source);
    const b = g.nodes.get(e.target);
    if (!a || !b || a.type === 'annotation' || b.type === 'annotation') continue;
    if (a.type === 'start' || b.type === 'end' || a.type === 'end' || b.type === 'start') continue;
    if (a.departmentId && b.departmentId && a.departmentId !== b.departmentId) handoffEdges.push(e.id);
  }
  const systems = [...new Set(work.flatMap((n) => n.systems))].sort();

  const volume = p.settings.monthlyVolume;
  const e = total.exp;
  const monthly = {
    labourHours: e && volume !== null ? (e.labourMin / 60) * volume : null,
    cost: e && volume !== null && costComplete ? (e.labourCost + e.otherCost) * volume : null,
    labourCost: e && volume !== null && costComplete ? e.labourCost * volume : null,
  };

  return {
    expected: total.exp,
    lo: total.lo,
    hi: total.hi,
    missing: missingList,
    timeComplete,
    costComplete,
    status,
    contributions,
    issues,
    volume,
    periodMonths: p.settings.periodMonths || 12,
    monthly,
    structure: {
      steps: work.length,
      manual: work.filter((n) => manualTypes.has(n.type) && n.mode === 'manual').length,
      approvals: work.filter((n) => n.type === 'approval').length,
      decisions: work.filter((n) => n.type === 'decision').length,
      departments: deptIds.size,
      handoffs: handoffEdges.length,
      handoffEdges,
      systems,
    },
    graph: g,
  };
}

/** Pure helpers exposed for tests and the finance module. */
export const monthlyCost = (costPerTxn: number, volume: number) => costPerTxn * volume;
export const annualCost = (monthly: number, months = 12) => monthly * months;
export const labourEffortHours = (activeMin: number, employees: number) => (activeMin / 60) * employees;
export const labourCostOf = (effortHours: number, rate: number) => effortHours * rate;
export const expectedBranchValue = (branches: { p: number; v: number }[]): number | null => {
  const t = branches.reduce((s, b) => s + b.p, 0);
  if (Math.abs(t - 100) > 0.01 || branches.some((b) => b.p < 0)) return null;
  return branches.reduce((s, b) => s + (b.p / 100) * b.v, 0);
};

export type { R };
