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
  const first = p.nodes.find((n) => n.id === f.nodeIds[0]);
  const name = first?.label ?? 'the highlighted step';
  switch (f.id) {
    case 'waiting':
      return { supported: true, summary: `Reduce waiting time on “${name}” by 50% in the proposed version.`, targetIds: [f.nodeIds[0]] };
    case 'effort':
      return { supported: true, summary: `Model system-assisted work on “${name}” (active time reduced by 40%).`, targetIds: [f.nodeIds[0]] };
    case 'approvals':
      return { supported: true, summary: `Model faster review on “${name}” by halving its waiting time.`, targetIds: [f.nodeIds[0]] };
    case 'rework':
      return { supported: true, summary: `Halve the rework probability on “${name}” by capturing complete inputs upfront.`, targetIds: [f.nodeIds[0]] };
    case 'duplicate':
      return { supported: true, summary: `Mark “${name}” as system-assisted and halve its active time.`, targetIds: [f.nodeIds[0]] };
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
    switch (f.id) {
      case 'waiting':
      case 'approvals': {
        if (n.waiting.value === null || n.waiting.value <= 0) return n;
        changed = true;
        return { ...n, waiting: { ...n.waiting, value: Math.max(0, Math.round(n.waiting.value * 5) / 10) } };
      }
      case 'effort': {
        if (n.active.value === null || n.active.value <= 0) return n;
        changed = true;
        return { ...n, mode: 'system-assisted' as const, active: { ...n.active, value: Math.max(0, Math.round(n.active.value * 6) / 10) } };
      }
      case 'rework': {
        if (!n.reworkProbability || n.reworkProbability <= 0) return n;
        changed = true;
        return { ...n, reworkProbability: Math.round(n.reworkProbability * 0.5) };
      }
      case 'duplicate': {
        changed = true;
        const nextActive = n.active.value !== null ? Math.max(0, Math.round(n.active.value * 5) / 10) : null;
        return {
          ...n,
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

/** Compare current and proposed process nodes by label/id to highlight changes. */
export function diffProcesses(current: Process, proposed: Process): NodeDiffItem[] {
  const skip = (n: ProcessNode) => n.type === 'start' || n.type === 'end' || n.type === 'annotation';
  const curNodes = current.nodes.filter((n) => !skip(n));
  const propNodes = proposed.nodes.filter((n) => !skip(n));
  const byLabelCur = new Map(curNodes.map((n) => [n.label.trim().toLowerCase(), n]));
  const byLabelProp = new Map(propNodes.map((n) => [n.label.trim().toLowerCase(), n]));
  const hpdC = current.settings.workingHoursPerDay;
  const hpdP = proposed.settings.workingHoursPerDay;
  const out: NodeDiffItem[] = [];

  for (const cn of curNodes) {
    const k = cn.label.trim().toLowerCase();
    const pn = byLabelProp.get(k);
    if (!pn) {
      out.push({ label: cn.label, status: 'removed', before: cn, changes: ['Removed in proposed process'] });
      continue;
    }
    const changes: string[] = [];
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
    if (cDept !== pDept) changes.push(`Owner: ${cDept} → ${pDept}`);
    if (changes.length) out.push({ label: pn.label, status: 'modified', before: cn, after: pn, changes });
    else out.push({ label: pn.label, status: 'unchanged', before: cn, after: pn, changes: [] });
  }

  for (const pn of propNodes) {
    const k = pn.label.trim().toLowerCase();
    if (!byLabelCur.has(k)) {
      out.push({ label: pn.label, status: 'added', after: pn, changes: ['Added in proposed process'] });
    }
  }
  return out;
}
