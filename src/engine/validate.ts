import { analyseGraph } from './graph';
import type { Process, ProcessEdge } from './types';

export interface ValidationIssue {
  id: string;
  level: 'error' | 'warning' | 'info';
  message: string;
  nodeIds: string[];
  edgeIds: string[];
}

const neg = (v: number | null | undefined) => v !== null && v !== undefined && v < 0;

/** Choose the missing canonical outcome when connecting from a decision. */
export function nextDecisionOutcome(edges: ProcessEdge[]): 'Yes' | 'No' | null {
  const outcomes = new Set(edges.filter((e) => e.label).map((e) => e.label!.trim().toLowerCase()));
  if (edges.length >= 2) return null;
  if (!outcomes.has('yes')) return 'Yes';
  if (!outcomes.has('no')) return 'No';
  return null;
}

/** Helpful, non-blocking validation of the process graph and its inputs. */
export function validate(p: Process): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const g = analyseGraph(p);
  const push = (level: ValidationIssue['level'], message: string, nodeIds: string[] = [], edgeIds: string[] = []) =>
    out.push({ id: `${level}-${out.length}`, level, message, nodeIds, edgeIds });

  if (g.flowNodes.length === 0) return out;
  if (g.starts.length === 0) push('warning', 'Add a start point so the process can be calculated.');
  if (g.starts.length > 1) push('warning', 'There is more than one start point. Calculations use the first one.', g.starts.map((n) => n.id));
  if (g.ends.length === 0) push('warning', 'Add an end point to show where the process completes.');

  const disconnected = g.flowNodes.filter(
    (n) => (g.incoming.get(n.id) || []).length === 0 && (g.forwardOut.get(n.id) || []).length + (g.backOut.get(n.id) || []).length === 0,
  );
  if (disconnected.length)
    push('warning', `${disconnected.length} step${disconnected.length > 1 ? 's are' : ' is'} not connected to anything.`, disconnected.map((n) => n.id));
  const dead = [...g.deadEnds].filter((id) => !disconnected.some((d) => d.id === id));
  if (dead.length) push('info', 'Some steps do not lead to an end point.', dead);

  for (const e of p.edges) {
    const a = g.nodes.get(e.source);
    const b = g.nodes.get(e.target);
    if (!a || !b) continue;
    if (b.type === 'start' || a.type === 'end' || a.type === 'annotation' || b.type === 'annotation')
      push('error', `The connection from “${a.label}” to “${b.label}” is not valid.`, [a.id, b.id], [e.id]);
    if (neg(e.probability) || (e.probability ?? 0) > 100)
      push('error', `A branch probability must be between 0% and 100%.`, [a.id], [e.id]);
  }

  for (const n of g.flowNodes) {
    const outs = [...(g.forwardOut.get(n.id) || []), ...(g.backOut.get(n.id) || [])];
    if (n.type === 'decision') {
      const labels = outs.map((e) => (e.label || '').trim().toLowerCase());
      const yesCount = labels.filter((x) => x === 'yes').length;
      const noCount = labels.filter((x) => x === 'no').length;
      if (outs.length !== 2 || yesCount !== 1 || noCount !== 1)
        push('warning', `Decision “${n.label}” needs exactly one connected Yes path and one connected No path.`, [n.id], outs.filter((e) => !['yes', 'no'].includes((e.label || '').trim().toLowerCase())).map((e) => e.id));
      const duplicateOutcome = yesCount > 1 || noCount > 1;
      if (duplicateOutcome) push('warning', `Decision “${n.label}” has a duplicated outcome. Keep one Yes path and one No path.`, [n.id], outs.map((e) => e.id));
      const unl = outs.filter((e) => !e.label || !e.label.trim());
      if (unl.length && !duplicateOutcome) push('warning', `Label each path leaving “${n.label}” as Yes or No.`, [n.id], unl.map((e) => e.id));
      const ps = outs.map((e) => e.probability);
      if (ps.some((x) => x !== null && x !== undefined)) {
        const t = ps.reduce<number>((s, x) => s + (x ?? 0), 0);
        if (t > 100.01) push('error', `Branch probabilities at “${n.label}” exceed 100% (currently ${t}%).`, [n.id], outs.map((e) => e.id));
        else if (Math.abs(t - 100) > 0.01 || ps.some((x) => x === null || x === undefined))
          push('warning', `Branch probabilities at “${n.label}” total ${t}%. They must total 100% for an expected-value result.`, [n.id], outs.map((e) => e.id));
      }
    } else if (outs.length > 1 && n.type !== 'start' && n.type !== 'end') {
      push('info', `Paths leaving “${n.label}” are treated as running in parallel.`, [n.id]);
    }
    for (const [v, label] of [
      [n.active.value, 'active time'],
      [n.waiting.value, 'waiting time'],
      [n.reworkDuration.value, 'rework duration'],
    ] as const)
      if (neg(v)) push('error', `“${n.label}” has a negative ${label}.`, [n.id]);
    if (neg(n.employees)) push('error', `“${n.label}” has a negative number of employees.`, [n.id]);
    if (neg(n.hourlyRate) || neg(n.otherCost)) push('error', `“${n.label}” has a negative cost.`, [n.id]);
    if (neg(n.reworkProbability) || (n.reworkProbability ?? 0) > 100)
      push('error', `“${n.label}” rework probability must be between 0% and 100%.`, [n.id]);
  }

  for (const b of g.backEdges) {
    const src = g.nodes.get(b.source)!;
    if (src.type !== 'decision' || b.probability === null || b.probability === undefined || !b.maxIterations)
      push(
        'warning',
        `The loop back from “${src.label}” is not yet supported: it must leave a decision and have a probability and a maximum number of repeats.`,
        [src.id],
        [b.id],
      );
  }
  if (neg(p.settings.monthlyVolume)) push('error', 'Monthly volume cannot be negative.');
  if (neg(p.settings.defaultHourlyRate)) push('error', 'The default labour rate cannot be negative.');
  if (p.departments.some((d) => neg(d.hourlyRate))) push('error', 'A department labour rate cannot be negative.');
  return out;
}
