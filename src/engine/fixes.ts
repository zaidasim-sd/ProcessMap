import type { Finding } from './findings';
import type { Process, ProcessNode } from './types';
import { toMinutes } from './units';

export interface FixPreview {
  supported: boolean;
  summary: string;
  targetIds: string[];
  reason?: string;
}

const SUPPORTED_FIXES = new Set(['waiting', 'effort', 'approvals', 'rework', 'duplicate']);

export function canFix(f: Finding): boolean {
  return SUPPORTED_FIXES.has(f.id);
}

/** Describe what a rule-based fix will change without mutating the process. */
export function describeFix(p: Process, f: Finding): FixPreview {
  if (!f.nodeIds.length || !canFix(f)) {
    return {
      supported: false,
      summary: 'No automatic fix is available for this observation.',
      targetIds: f.nodeIds,
      reason: 'This finding requires a business or structural decision that cannot be applied safely without your input.',
    };
  }
  const candidates = f.nodeIds.map((id) => p.nodes.find((n) => n.id === id)).filter((n): n is ProcessNode => !!n);
  const relevant = f.id === 'approvals' || f.id === 'waiting' ? candidates.find((n) => n.waiting.value !== null && n.waiting.value > 0) : f.id === 'effort' ? candidates.find((n) => n.active.value !== null && n.active.value > 0) : f.id === 'rework' ? candidates.find((n) => !!n.reworkProbability && n.reworkProbability > 0) : candidates[0];
  const first = relevant;
  if (!first) return { supported: false, summary: 'No further automatic change applies to the highlighted step.', targetIds: f.nodeIds, reason: 'The relevant model input is empty or already at its minimum.' };
  if (first.meta?.[`fix:${f.id}`] === 'applied') return { supported: false, summary: 'This recommendation has already been applied to this proposed step.', targetIds: [first.id], reason: 'Review or edit the proposed process before applying another recommendation.' };
  const name = first?.label ?? 'the highlighted step';
  switch (f.id) {
    case 'waiting':
      return { supported: true, summary: `Reduce waiting time on “${name}” by 50% in the proposed version.`, targetIds: [first.id] };
    case 'effort':
      return { supported: true, summary: `Model system-assisted work on “${name}” (active time reduced by 40%).`, targetIds: [first.id] };
    case 'approvals':
      return { supported: true, summary: `Model faster review on “${name}” by halving its waiting time.`, targetIds: [first.id] };
    case 'rework':
      return { supported: true, summary: `Halve the rework probability on “${name}” by capturing complete inputs upfront.`, targetIds: [first.id] };
    case 'duplicate':
      return { supported: true, summary: `Mark “${name}” as system-assisted and halve its active time.`, targetIds: [first.id] };
    default:
      return { supported: false, summary: 'No automatic fix is available.', targetIds: f.nodeIds };
  }
}

/** Apply a deterministic, non-destructive transformation to a proposed process copy. */
export function applyFix(proposed: Process, f: Finding): { process: Process; applied: boolean; summary: string } {
  const preview = describeFix(proposed, f);
  if (!preview.supported || !preview.targetIds.length) {
    return { process: proposed, applied: false, summary: preview.reason || preview.summary };
  }
  const targetId = preview.targetIds[0];
  let changed = false;
  const nodes = proposed.nodes.map((n) => {
    if (n.id !== targetId) return n;
    const meta = { ...n.meta, [`fix:${f.id}`]: 'applied' };
    switch (f.id) {
      case 'waiting':
      case 'approvals': {
        if (n.waiting.value === null || n.waiting.value <= 0) return n;
        changed = true;
        return { ...n, meta, waiting: { ...n.waiting, value: Math.max(0, Math.round(n.waiting.value * 5) / 10) } };
      }
      case 'effort': {
        if (n.active.value === null || n.active.value <= 0) return n;
        changed = true;
        return { ...n, meta, mode: 'system-assisted' as const, active: { ...n.active, value: Math.max(0, Math.round(n.active.value * 6) / 10) } };
      }
      case 'rework': {
        if (!n.reworkProbability || n.reworkProbability <= 0) return n;
        changed = true;
        return { ...n, meta, reworkProbability: Math.round(n.reworkProbability * 0.5) };
      }
      case 'duplicate': {
        changed = true;
        const nextActive = n.active.value !== null ? Math.max(0, Math.round(n.active.value * 5) / 10) : null;
        return {
          ...n,
          meta,
          mode: 'system-assisted' as const,
          active: { ...n.active, value: nextActive },
          tags: n.tags.filter((t) => t !== 'repetitive-entry' && t !== 'duplicate-records'),
        };
      }
      default:
        return n;
    }
  });
  return {
    process: changed ? { ...proposed, nodes, updatedAt: Date.now() } : proposed,
    applied: changed,
    summary: changed ? preview.summary : 'No further automatic reduction applies to this step.',
  };
}

export type DiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface NodeDiffItem {
  label: string;
  status: DiffStatus;
  before?: ProcessNode;
  after?: ProcessNode;
  changes: string[];
}

/** Compare flow nodes by stable ID; labels are editable content, not identity. */
export function diffProcesses(current: Process, proposed: Process): NodeDiffItem[] {
  const skip = (n: ProcessNode) => n.type === 'start' || n.type === 'end' || n.type === 'annotation';
  const curNodes = current.nodes.filter((n) => !skip(n));
  const propNodes = proposed.nodes.filter((n) => !skip(n));
  const byIdCur = new Map(curNodes.map((n) => [n.id, n]));
  const byIdProp = new Map(propNodes.map((n) => [n.id, n]));
  const hpdC = current.settings.workingHoursPerDay;
  const hpdP = proposed.settings.workingHoursPerDay;
  const out: NodeDiffItem[] = [];

  for (const cn of curNodes) {
    const pn = byIdProp.get(cn.id);
    if (!pn) {
      out.push({ label: cn.label, status: 'removed', before: cn, changes: ['Removed in proposed process'] });
      continue;
    }
    const changes: string[] = [];
    if (cn.label !== pn.label) changes.push(`Name: ${cn.label} → ${pn.label}`);
    if (cn.type !== pn.type) changes.push(`Type: ${cn.type} → ${pn.type}`);
    if ((cn.role || '') !== (pn.role || '')) changes.push(`Owner: ${cn.role || '—'} → ${pn.role || '—'}`);
    if ((cn.description || '') !== (pn.description || '')) changes.push('Description changed');
    if (cn.employees !== pn.employees) changes.push(`Employees: ${cn.employees ?? '—'} → ${pn.employees ?? '—'}`);
    if (cn.hourlyRate !== pn.hourlyRate) changes.push(`Hourly rate: ${cn.hourlyRate ?? '—'} → ${pn.hourlyRate ?? '—'}`);
    if (cn.otherCost !== pn.otherCost) changes.push(`Other direct cost: ${cn.otherCost ?? '—'} → ${pn.otherCost ?? '—'}`);
    if (cn.errorRate !== pn.errorRate) changes.push(`Error rate: ${cn.errorRate ?? '—'}% → ${pn.errorRate ?? '—'}%`);
    if (cn.capacityPerDay !== pn.capacityPerDay) changes.push(`Daily capacity: ${cn.capacityPerDay ?? '—'} → ${pn.capacityPerDay ?? '—'}`);
    if (cn.systems.join('|') !== pn.systems.join('|')) changes.push('Systems used changed');
    if (cn.tags.join('|') !== pn.tags.join('|')) changes.push('Improvement tags changed');
    const ca = toMinutes(cn.active, hpdC);
    const pa = toMinutes(pn.active, hpdP);
    if (ca !== pa) changes.push(`Active time: ${ca ?? '—'} → ${pa ?? '—'} min`);
    const cw = toMinutes(cn.waiting, hpdC);
    const pw = toMinutes(pn.waiting, hpdP);
    if (cw !== pw) changes.push(`Waiting time: ${cw ?? '—'} → ${pw ?? '—'} min`);
    if (cn.mode !== pn.mode) changes.push(`Mode: ${cn.mode} → ${pn.mode}`);
    if ((cn.reworkProbability ?? 0) !== (pn.reworkProbability ?? 0)) {
      changes.push(`Rework: ${cn.reworkProbability ?? 0}% → ${pn.reworkProbability ?? 0}%`);
    }
    const cDept = current.departments.find((d) => d.id === cn.departmentId)?.name ?? 'Unassigned';
    const pDept = proposed.departments.find((d) => d.id === pn.departmentId)?.name ?? 'Unassigned';
    if (cDept !== pDept) changes.push(`Department: ${cDept} → ${pDept}`);
    if (changes.length) out.push({ label: pn.label, status: 'modified', before: cn, after: pn, changes });
    else out.push({ label: pn.label, status: 'unchanged', before: cn, after: pn, changes: [] });
  }

  for (const pn of propNodes) {
    if (!byIdCur.has(pn.id)) {
      out.push({ label: pn.label, status: 'added', after: pn, changes: ['Added in proposed process'] });
    }
  }
  return out;
}

export interface EdgeDiffItem {
  id: string;
  status: 'added' | 'removed' | 'modified';
  before?: Process['edges'][number];
  after?: Process['edges'][number];
  label: string;
  changes: string[];
}

/** Compare connections by stable edge ID, including destination and branch label changes. */
export function diffConnections(current: Process, proposed: Process): EdgeDiffItem[] {
  const currentNodes = new Map(current.nodes.map((n) => [n.id, n.label]));
  const proposedNodes = new Map(proposed.nodes.map((n) => [n.id, n.label]));
  const oldEdges = new Map(current.edges.map((e) => [e.id, e]));
  const newEdges = new Map(proposed.edges.map((e) => [e.id, e]));
  const out: EdgeDiffItem[] = [];
  const describe = (e: Process['edges'][number], ns: Map<string, string>) => `${ns.get(e.source) ?? e.source} → ${ns.get(e.target) ?? e.target}`;
  for (const edge of current.edges) {
    const next = newEdges.get(edge.id);
    if (!next) {
      out.push({ id: edge.id, status: 'removed', before: edge, label: describe(edge, currentNodes), changes: ['Connection removed in proposed process'] });
      continue;
    }
    const changes: string[] = [];
    if (edge.source !== next.source || edge.target !== next.target) changes.push(`Destination: ${describe(edge, currentNodes)} → ${describe(next, proposedNodes)}`);
    if ((edge.label || '') !== (next.label || '')) changes.push(`Branch label: ${edge.label || '—'} → ${next.label || '—'}`);
    if ((edge.probability ?? null) !== (next.probability ?? null)) changes.push(`Probability: ${edge.probability ?? '—'}% → ${next.probability ?? '—'}%`);
    if (changes.length) out.push({ id: edge.id, status: 'modified', before: edge, after: next, label: describe(next, proposedNodes), changes });
  }
  for (const edge of proposed.edges) if (!oldEdges.has(edge.id)) out.push({ id: edge.id, status: 'added', after: edge, label: describe(edge, proposedNodes), changes: ['Connection added in proposed process'] });
  return out;
}
