import { describe, expect, it } from 'vitest';
import { purchaseCurrent, TEMPLATES } from '../data/templates';
import { applyFix, canFix, diffProcesses } from './fixes';
import { findings } from './findings';
import { calculate } from './calc';
import { validate } from './validate';

describe('Sprint 2: templates', () => {
  const names = [
    'Task Review and Approval Workflow',
    'Mobile App Release and Publishing Workflow',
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
      const text = JSON.stringify(proc).toLowerCase();
      expect(text).not.toContain('glassbox');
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
  });

  it('detects unconnected decision branches in validation', () => {
    const proc = purchaseCurrent();
    const dec = proc.nodes.find((n) => n.type === 'decision')!;
    const trimmed = { ...proc, edges: proc.edges.filter((e) => e.source !== dec.id) };
    const issues = validate(trimmed);
    expect(issues.some((i) => i.message.includes('two outgoing paths'))).toBe(true);
  });
});
