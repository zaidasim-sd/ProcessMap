import { describe, expect, it } from 'vitest';
import { annualCost, calculate, expectedBranchValue, labourCostOf, labourEffortHours, monthlyCost } from './calc';
import { edge, makeNode, makeProcess, defaultSettings } from './build';
import { financeCalc, pctChange } from './finance';
import { validate } from './validate';

const S = (id: string) => makeNode(id, 'start', 'Start', null);
const E = (id: string) => makeNode(id, 'end', 'End', null);

describe('time calculations', () => {
  it('sequential process', () => {
    const p = makeProcess({
      name: 'seq',
      settings: defaultSettings({ defaultHourlyRate: 20 }),
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 30, w: 60, wu: 'min' }), makeNode('b', 'activity', 'B', null, { a: 15, w: 120, wu: 'min' }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'b'), edge('b', 'e')],
    });
    const r = calculate(p);
    expect(r.expected!.active).toBe(45);
    expect(r.expected!.waiting).toBe(180);
    expect(r.expected!.elapsed).toBe(225);
    expect(r.status).toBe('complete');
  });

  it('parallel process uses the longest branch for elapsed time; labour is additive', () => {
    const p = makeProcess({
      name: 'par',
      settings: defaultSettings({ defaultHourlyRate: 20 }),
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 60, w: 0 }), makeNode('b', 'activity', 'B', null, { a: 90, w: 0 }), E('e')],
      edges: [edge('s', 'a'), edge('s', 'b'), edge('a', 'e'), edge('b', 'e')],
    });
    const r = calculate(p);
    expect(r.expected!.elapsed).toBe(90);
    expect(r.expected!.labourMin).toBe(150);
  });

  it('business days use configured working hours', () => {
    const p = makeProcess({
      name: 'bd',
      settings: defaultSettings({ workingHoursPerDay: 7.5, defaultHourlyRate: 1 }),
      nodes: [S('s'), makeNode('a', 'waiting', 'Wait', null, { w: 2, wu: 'd' }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'e')],
    });
    expect(calculate(p).expected!.waiting).toBe(2 * 7.5 * 60);
  });
});

describe('labour and cost', () => {
  it('labour cost: 30 min × 2 employees × $20/h', () => {
    expect(labourEffortHours(30, 2)).toBe(1);
    expect(labourCostOf(1, 20)).toBe(20);
    const p = makeProcess({
      name: 'lab',
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 30, w: 0, e: 2, r: 20 }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'e')],
    });
    const r = calculate(p);
    expect(r.expected!.labourMin / 60).toBe(1);
    expect(r.expected!.labourCost).toBe(20);
  });

  it('monthly and annual cost', () => {
    expect(monthlyCost(25, 200)).toBe(5000);
    expect(annualCost(5000)).toBe(60000);
    const p = makeProcess({
      name: 'm',
      settings: defaultSettings({ monthlyVolume: 200 }),
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 60, w: 0, e: 1, r: 25 }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'e')],
    });
    const r = calculate(p);
    expect(r.monthly.cost).toBe(5000);
    expect(r.monthly.cost! * r.periodMonths).toBe(60000);
  });

  it('waiting time is not labour cost unless people are occupied', () => {
    const p = makeProcess({
      name: 'w',
      nodes: [S('s'), makeNode('a', 'approval', 'Approve', null, { a: 5, w: 16, e: 1, r: 60 }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'e')],
    });
    expect(calculate(p).expected!.labourCost).toBe(5);
  });

  it('conditional branches: 70% × $10 + 30% × $30 = $16', () => {
    expect(expectedBranchValue([{ p: 70, v: 10 }, { p: 30, v: 30 }])).toBe(16);
    const p = makeProcess({
      name: 'br',
      nodes: [
        S('s'),
        makeNode('d', 'decision', 'OK?', null, { e: null }),
        makeNode('a', 'activity', 'A', null, { a: 0, w: 0, e: 0, oc: 10 }),
        makeNode('b', 'activity', 'B', null, { a: 0, w: 0, e: 0, oc: 30 }),
        E('e'),
      ],
      edges: [edge('s', 'd'), edge('d', 'a', 'Yes', 70), edge('d', 'b', 'No', 30), edge('a', 'e'), edge('b', 'e')],
    });
    const r = calculate(p);
    expect(r.expected!.otherCost).toBeCloseTo(16, 10);
  });

  it('missing probabilities produce a range, not an invented expected value', () => {
    const p = makeProcess({
      name: 'br2',
      nodes: [
        S('s'),
        makeNode('d', 'decision', 'OK?', null, { e: null }),
        makeNode('a', 'activity', 'A', null, { a: 10, w: 0, e: 1, r: 60 }),
        makeNode('b', 'activity', 'B', null, { a: 30, w: 0, e: 1, r: 60 }),
        E('e'),
      ],
      edges: [edge('s', 'd'), edge('d', 'a', 'Yes'), edge('d', 'b', 'No'), edge('a', 'e'), edge('b', 'e')],
    });
    const r = calculate(p);
    expect(r.expected).toBeNull();
    expect(r.lo.elapsed).toBe(10);
    expect(r.hi.elapsed).toBe(30);
  });

  it('bounded loop-back adds expected rework', () => {
    const p = makeProcess({
      name: 'loop',
      nodes: [
        S('s'),
        makeNode('a', 'activity', 'Prepare', null, { a: 10, w: 0, e: 1, r: 60 }),
        makeNode('d', 'decision', 'Complete?', null, { e: null }),
        E('e'),
      ],
      edges: [edge('s', 'a'), edge('a', 'd'), edge('d', 'e', 'Yes', 80), edge('d', 'a', 'No', 20, 1)],
    });
    const r = calculate(p);
    // one extra iteration with probability 0.2 → 10 × 1.2 = 12 minutes
    expect(r.expected!.active).toBeCloseTo(12, 10);
  });
});

describe('missing and invalid information', () => {
  it('missing labour rate gives an incomplete estimate, not zero', () => {
    const p = makeProcess({
      name: 'miss',
      settings: defaultSettings({ monthlyVolume: 100 }),
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 30, w: 0, e: 1 }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'e')],
    });
    const r = calculate(p);
    expect(r.costComplete).toBe(false);
    expect(r.status).toBe('partial');
    expect(r.monthly.cost).toBeNull();
    expect(r.missing.some((m) => m.field === 'rate')).toBe(true);
  });

  it('deliberate zero is distinguished from unknown', () => {
    const p = makeProcess({
      name: 'zero',
      settings: defaultSettings({ defaultHourlyRate: 10 }),
      nodes: [S('s'), makeNode('a', 'activity', 'A', null, { a: 0, w: 0 }), makeNode('b', 'activity', 'B', null, { a: 5 }), E('e')],
      edges: [edge('s', 'a'), edge('a', 'b'), edge('b', 'e')],
    });
    const r = calculate(p);
    expect(r.missing.filter((m) => m.nodeId === 'a')).toHaveLength(0);
    expect(r.missing.filter((m) => m.nodeId === 'b').map((m) => m.field)).toEqual(['waiting']);
  });

  it('rejects negative times and probabilities over 100%', () => {
    const p = makeProcess({
      name: 'bad',
      nodes: [
        S('s'),
        makeNode('a', 'activity', 'A', null, { a: -5, w: 0 }),
        makeNode('d', 'decision', 'D', null),
        E('e'),
        E('e2'),
      ],
      edges: [edge('s', 'a'), edge('a', 'd'), edge('d', 'e', 'Yes', 80), edge('d', 'e2', 'No', 40)],
    });
    const v = validate(p);
    expect(v.some((i) => i.level === 'error' && i.message.includes('negative'))).toBe(true);
    expect(v.some((i) => i.level === 'error' && i.message.includes('exceed 100%'))).toBe(true);
  });
});

describe('financial impact', () => {
  it('payback, first-year net benefit and ROI', () => {
    const f = financeCalc({ oneTime: 6000, realizableMonthlySavings: 1000, otherMonthlyBenefits: 0, recurringMonthly: 250 });
    expect(f.netMonthly).toBe(750);
    expect(f.paybackMonths).toBe(8);
    expect(f.firstYearNet).toBe(3000);
    expect(f.roiPct).toBe(50);
  });
  it('no payback when net benefit is zero or negative; no ROI on zero investment', () => {
    expect(financeCalc({ oneTime: 6000, realizableMonthlySavings: 200, otherMonthlyBenefits: 0, recurringMonthly: 250 }).paybackMonths).toBeNull();
    expect(financeCalc({ oneTime: 6000, realizableMonthlySavings: 250, otherMonthlyBenefits: 0, recurringMonthly: 250 }).paybackMonths).toBeNull();
    expect(financeCalc({ oneTime: 0, realizableMonthlySavings: 500, otherMonthlyBenefits: 0, recurringMonthly: 0 }).roiPct).toBeNull();
  });
  it('percentage change guards a zero baseline', () => {
    expect(pctChange(0, 5)).toBeNull();
    expect(pctChange(200, 150)).toBe(-25);
  });
});
