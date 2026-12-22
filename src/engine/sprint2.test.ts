import { describe, expect, it } from 'vitest';
import { purchaseCurrent, TEMPLATES } from '../data/templates';
import { applyFix, canFix, diffConnections, diffProcesses } from './fixes';
import { findings } from './findings';
import { calculate } from './calc';
import { nextDecisionOutcome, validate } from './validate';

describe('Sprint 2: templates', () => {
  const names = [
    'Trello Task Review Flow',
    'EZOrder Play Store Release Workflow',
    'Website Change Approval Workflow',
    'New Client Project Intake and Kickoff',
  ];

  it('includes all four Vision71 templates as buildable processes', () => {
    for (const name of names) {
      const tpl = TEMPLATES.find((t) => t.name === name);
      expect(tpl, `missing template ${name}`).toBeTruthy();
      expect(typeof tpl!.build).toBe('function');
      const proc = tpl!.build!();
      expect(proc.nodes.length).toBeGreaterThan(3);
      expect(proc.edges.length).toBeGreaterThan(3);
      expect(proc.nodes.filter((n) => n.type === 'decision').every((n) => {
        const outs = proc.edges.filter((e) => e.source === n.id);
        return outs.length === 2 && new Set(outs.map((e) => e.label?.trim().toLowerCase())).size === 2 && outs.some((e) => e.label?.trim().toLowerCase() === 'yes') && outs.some((e) => e.label?.trim().toLowerCase() === 'no') && outs.every((e) => proc.nodes.some((target) => target.id === e.target));
      })).toBe(true);
      const text = JSON.stringify(proc).toLowerCase();
      expect(text).not.toContain('glassbox');
      expect(text).not.toMatch(/\b(alice|bob|charlie|john smith|jane smith)\b/);
    }
  });

  it('keeps every built-in template decision at exactly Yes and No', () => {
    for (const template of TEMPLATES.filter((t) => t.build)) {
      const proc = template.build!();
      for (const decision of proc.nodes.filter((n) => n.type === 'decision')) {
        const outs = proc.edges.filter((e) => e.source === decision.id);
        expect(outs.map((e) => e.label?.trim().toLowerCase()).sort(), `${template.name}: ${decision.label}`).toEqual(['no', 'yes']);
      }
    }
  });
});

describe('Sprint 2: rule-based Show the fix & Compare diff', () => {
  it('applies waiting fix to proposed copy without mutating current', () => {
    const cur = purchaseCurrent();
    const res = calculate(cur);
    const fs = findings(cur, res);
    const waitFinding = fs.find((f) => f.id === 'waiting');
    expect(waitFinding).toBeTruthy();
    expect(canFix(waitFinding!)).toBe(true);

    const beforeWait = cur.nodes.find((n) => n.id === waitFinding!.nodeIds[0])!.waiting.value;
    const fixed = applyFix(cur, waitFinding!);
    expect(fixed.applied).toBe(true);
    expect(cur.nodes.find((n) => n.id === waitFinding!.nodeIds[0])!.waiting.value).toBe(beforeWait);

    const diff = diffProcesses(cur, fixed.process);
    expect(diff.some((d) => d.status === 'modified')).toBe(true);
    const repeated = applyFix(fixed.process, waitFinding!);
    expect(repeated.applied).toBe(false);
    expect(repeated.process).toBe(fixed.process);
  });

  it('detects unconnected decision branches in validation', () => {
    const proc = purchaseCurrent();
    const dec = proc.nodes.find((n) => n.type === 'decision')!;
    const trimmed = { ...proc, edges: proc.edges.filter((e) => e.source !== dec.id) };
    const issues = validate(trimmed);
    expect(issues.some((i) => i.message.includes('exactly one connected Yes path'))).toBe(true);
  });

  it('accepts two labelled decision outcomes and flags zero or one outgoing branch', () => {
    const proc = purchaseCurrent();
    const dec = proc.nodes.find((n) => n.type === 'decision')!;
    const original = proc.edges.filter((e) => e.source === dec.id);
    expect(original).toHaveLength(2);
    expect(validate({ ...proc, edges: proc.edges.filter((e) => e.source !== dec.id) }).some((i) => i.message.includes('exactly one connected Yes path'))).toBe(true);
    expect(validate({ ...proc, edges: proc.edges.filter((e) => e.id !== original[1].id) }).some((i) => i.message.includes('exactly one connected Yes path'))).toBe(true);
    expect(validate({ ...proc, edges: proc.edges.map((e) => e.source === dec.id ? { ...e, label: e.id === original[0].id ? 'Yes' : 'No' } : e) }).some((i) => i.message.includes('Label each path'))).toBe(false);
    const wrong = proc.edges.map((e) => e.source === dec.id ? { ...e, label: 'Yes' } : e);
    expect(validate({ ...proc, edges: wrong }).some((i) => i.message.includes('duplicated outcome'))).toBe(true);
    const bad = proc.edges.map((e) => e.source === dec.id ? { ...e, label: 'Approve' } : e);
    expect(validate({ ...proc, edges: bad }).some((i) => i.message.includes('exactly one connected Yes path'))).toBe(true);
  });

  it('assigns Yes then No and makes a deleted outcome available again', () => {
    const proc = purchaseCurrent();
    const dec = proc.nodes.find((n) => n.type === 'decision')!;
    const outs = proc.edges.filter((e) => e.source === dec.id);
    expect(nextDecisionOutcome([])).toBe('Yes');
    expect(nextDecisionOutcome([{ ...outs[0], label: 'Yes' }])).toBe('No');
    expect(nextDecisionOutcome(outs.map((e, i) => ({ ...e, label: i === 0 ? 'Yes' : 'No' })))).toBeNull();
    expect(nextDecisionOutcome([{ ...outs[1], label: 'No' }])).toBe('Yes');
  });

  it('matches renamed steps by ID and handles duplicate labels without conflating nodes', () => {
    const current = purchaseCurrent();
    const pair = current.nodes.filter((n) => n.type === 'activity').slice(0, 2);
    const duplicateCurrent = { ...current, nodes: current.nodes.map((n) => pair.includes(n) ? { ...n, label: 'Duplicate name' } : n) };
    const proposed = { ...duplicateCurrent, nodes: duplicateCurrent.nodes.map((n) => n.id === pair[0].id ? { ...n, label: 'Renamed step', waiting: { ...n.waiting, value: (n.waiting.value ?? 0) + 10 } } : n) };
    const diffs = diffProcesses(duplicateCurrent, proposed);
    expect(diffs.filter((d) => d.status === 'modified')).toHaveLength(1);
    expect(diffs.find((d) => d.before?.id === pair[0].id)?.changes).toContain('Name: Duplicate name → Renamed step');
    expect(diffs.find((d) => d.before?.id === pair[1].id)?.status).toBe('unchanged');
  });

  it('identifies added and removed steps by stable IDs', () => {
    const current = purchaseCurrent();
    const added = { ...current.nodes.find((n) => n.type === 'activity')!, id: 'new-step', label: 'Added step' };
    const removed = current.nodes.find((n) => n.type === 'activity')!;
    const proposed = { ...current, nodes: [...current.nodes.filter((n) => n.id !== removed.id), added] };
    const diffs = diffProcesses(current, proposed);
    expect(diffs.some((d) => d.status === 'removed' && d.before?.id === removed.id)).toBe(true);
    expect(diffs.some((d) => d.status === 'added' && d.after?.id === added.id)).toBe(true);
  });

  it('detects added, removed, and changed decision connections by stable edge ID', () => {
    const current = purchaseCurrent();
    const decision = current.nodes.find((n) => n.type === 'decision')!;
    const outs = current.edges.filter((e) => e.source === decision.id);
    const currentEdge = outs[0];
    const proposed = { ...current, edges: current.edges.filter((e) => e.id !== outs[1].id).map((e) => e.id === currentEdge.id ? { ...e, label: 'No', target: outs[1].target } : e).concat([{ ...currentEdge, id: 'added-edge', target: outs[1].target, label: 'Yes' }]) };
    const changes = diffConnections(current, proposed);
    expect(changes.some((d) => d.status === 'removed' && d.id === outs[1].id)).toBe(true);
    expect(changes.some((d) => d.status === 'added' && d.id === 'added-edge')).toBe(true);
    expect(changes.some((d) => d.status === 'modified' && d.id === currentEdge.id && d.changes.some((c) => c.includes('Branch label')))).toBe(true);
    expect(changes.some((d) => d.status === 'modified' && d.id === currentEdge.id && d.changes.some((c) => c.includes('Destination')))).toBe(true);
  });

  it.each(['waiting', 'effort', 'approvals', 'rework', 'duplicate'])('tests the %s transformation end to end in the model', (id) => {
    const current = purchaseCurrent();
    const target = current.nodes.find((n) => id === 'approvals' ? n.type === 'approval' && (n.waiting.value ?? 0) > 0 : id === 'waiting' ? n.type === 'activity' && (n.waiting.value ?? 0) > 0 : n.type === 'activity' && (n.active.value ?? 0) > 0)!;
    const tagged = { ...target, reworkProbability: 40, tags: ['repetitive-entry'] };
    const source = { ...current, nodes: current.nodes.map((n) => n.id === target.id ? tagged : n) };
    const f = { id, title: id, what: '', inputs: '', why: '', investigate: '', nodeIds: [target.id], level: 'notice' as const };
    expect(canFix(f)).toBe(true);
    const original = source.nodes.find((n) => n.id === target.id)!;
    const result = applyFix(source, f);
    expect(result.applied).toBe(true);
    expect(source.nodes.find((n) => n.id === target.id)).toEqual(original);
    const changed = result.process.nodes.find((n) => n.id === target.id)!;
    if (id === 'waiting' || id === 'approvals') expect(changed.waiting.value).toBe((original.waiting.value ?? 0) * 0.5);
    if (id === 'effort') { expect(changed.active.value).toBe((original.active.value ?? 0) * 0.6); expect(changed.mode).toBe('system-assisted'); }
    if (id === 'rework') expect(changed.reworkProbability).toBe(20);
    if (id === 'duplicate') { expect(changed.active.value).toBe((original.active.value ?? 0) * 0.5); expect(changed.tags).not.toContain('repetitive-entry'); }
    expect(diffProcesses(source, result.process).find((d) => d.before?.id === target.id)?.status).toBe('modified');
    expect(applyFix(result.process, f).applied).toBe(false);
  });

  it('does not claim an unsupported finding was applied', () => {
    const p = purchaseCurrent();
    const f = { id: 'handoffs', title: 'Handoffs', what: '', inputs: '', why: '', investigate: '', nodeIds: ['n1'], level: 'notice' as const };
    expect(canFix(f)).toBe(false);
    expect(applyFix(p, f).applied).toBe(false);
  });
});
