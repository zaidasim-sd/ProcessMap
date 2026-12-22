import type { ProcessResult } from './calc';
import type { Process } from './types';
import { fmtDuration, fmtMoney, fmtPct, fmtHours } from './units';

export interface Finding {
  id: string;
  title: string;
  what: string;
  inputs: string;
  why: string;
  investigate: string;
  nodeIds: string[];
  level: 'notice' | 'exception';
}

/** Transparent, rule-based observations. Every finding states the inputs behind it. */
export function findings(p: Process, r: ProcessResult): Finding[] {
  const out: Finding[] = [];
  const hpd = p.settings.workingHoursPerDay;
  const contrib = [...r.contributions.values()].filter((c) => r.graph.nodes.get(c.nodeId));
  const label = (id: string) => r.graph.nodes.get(id)?.label ?? id;
  const w = (c: { weight: number | null }) => c.weight ?? 1;
  const weighted = contrib.some((c) => c.weight === null) ? ' (per execution; branch probabilities incomplete)' : ' (expected per request)';

  // Waiting time concentration
  const waitTotal = contrib.reduce((s, c) => s + c.own.waiting * w(c), 0);
  if (waitTotal > 0) {
    const top = [...contrib].sort((a, b) => b.own.waiting * w(b) - a.own.waiting * w(a)).filter((c) => c.own.waiting > 0).slice(0, 3);
    const share = (top[0].own.waiting * w(top[0])) / waitTotal;
    if (share >= 0.25)
      out.push({
        id: 'waiting',
        title: 'Waiting time is concentrated',
        what: `“${label(top[0].nodeId)}” accounts for ${fmtPct(share * 100)} of modelled waiting time.`,
        inputs: top.map((c) => `${label(c.nodeId)}: ${fmtDuration(c.own.waiting * w(c), hpd)} waiting`).join(' · ') + weighted,
        why: 'Waiting usually adds elapsed time without adding work. It is often the largest part of cycle time.',
        investigate: 'Why the work waits here: queue length, availability of approvers, or missing information.',
        nodeIds: top.map((c) => c.nodeId),
        level: 'notice',
      });
  }

  // Manual effort concentration
  const labTotal = contrib.reduce((s, c) => s + c.own.labourMin * w(c), 0);
  if (labTotal > 0) {
    const top = [...contrib].sort((a, b) => b.own.labourMin * w(b) - a.own.labourMin * w(a)).filter((c) => c.own.labourMin > 0).slice(0, 3);
    const share = (top[0].own.labourMin * w(top[0])) / labTotal;
    if (share >= 0.2)
      out.push({
        id: 'effort',
        title: 'Labour effort is concentrated',
        what: `“${label(top[0].nodeId)}” requires ${fmtPct(share * 100)} of the labour effort per request.`,
        inputs: top.map((c) => `${label(c.nodeId)}: ${fmtHours((c.own.labourMin * w(c)) / 60)}`).join(' · ') + weighted,
        why: 'Steps with the most effort are where improvements release the most capacity.',
        investigate: 'Whether this work can be simplified, standardised or supported by a system.',
        nodeIds: top.map((c) => c.nodeId),
        level: 'notice',
      });
  }

  // Cost concentration
  const costOf = (c: (typeof contrib)[number]) => (c.own.labourCost + c.own.otherCost) * w(c);
  const costTotal = contrib.reduce((s, c) => s + costOf(c), 0);
  if (costTotal > 0 && r.costComplete) {
    const top = [...contrib].sort((a, b) => costOf(b) - costOf(a)).filter((c) => costOf(c) > 0).slice(0, 3);
    out.push({
      id: 'cost',
      title: 'Highest-cost steps',
      what: `“${label(top[0].nodeId)}” is the most expensive step at ${fmtMoney(costOf(top[0]), p.settings)} per request.`,
      inputs: top.map((c) => `${label(c.nodeId)}: ${fmtMoney(costOf(c), p.settings)}`).join(' · ') + weighted,
      why: 'Cost per request multiplies with volume.',
      investigate: 'Labour rates, the number of people involved, and other direct costs entered for these steps.',
      nodeIds: top.map((c) => c.nodeId),
      level: 'notice',
    });
  }

  // Approvals
  const approvals = p.nodes.filter((n) => n.type === 'approval');
  if (approvals.length >= 2)
    out.push({
      id: 'approvals',
      title: 'Multiple approval stages',
      what: `The process contains ${approvals.length} approval points.`,
      inputs: approvals.map((n) => n.label).join(' · '),
      why: 'Each approval adds a queue. Several in sequence can lengthen cycle time considerably.',
      investigate: 'Whether approval limits, delegation or parallel review could reduce the number of stages.',
      nodeIds: approvals.map((n) => n.id),
      level: 'notice',
    });

  // Handoffs
  if (r.structure.handoffs >= 4) {
    const ids = new Set<string>();
    for (const eid of r.structure.handoffEdges) {
      const e = p.edges.find((x) => x.id === eid);
      if (e) {
        ids.add(e.source);
        ids.add(e.target);
      }
    }
    out.push({
      id: 'handoffs',
      title: 'Frequent departmental handoffs',
      what: `Work changes department ${r.structure.handoffs} times.`,
      inputs: `Connections between steps assigned to different departments.`,
      why: 'Each handoff is a point where information can be lost or work can wait.',
      investigate: 'Whether responsibilities can be grouped, or information shared through one record.',
      nodeIds: [...ids],
      level: 'notice',
    });
  }

  // Rework exposure
  const rw = p.nodes.filter((n) => (n.reworkProbability ?? 0) >= 15);
  if (rw.length)
    out.push({
      id: 'rework',
      title: 'Rework exposure',
      what: `${rw.length} step${rw.length > 1 ? 's have' : ' has'} a rework probability of 15% or more.`,
      inputs: rw.map((n) => `${n.label}: ${n.reworkProbability}%`).join(' · '),
      why: 'Rework consumes effort twice and is often caused by incomplete information upstream.',
      investigate: 'The most common reasons work is sent back at these steps.',
      nodeIds: rw.map((n) => n.id),
      level: 'notice',
    });

  // Duplicate entry
  const dup = p.nodes.filter((n) => n.tags.includes('repetitive-entry') || n.tags.includes('duplicate-records'));
  if (dup.length)
    out.push({
      id: 'duplicate',
      title: 'Repeated data entry',
      what: `${dup.length} step${dup.length > 1 ? 's are' : ' is'} marked as re-entering information or creating duplicate records.`,
      inputs: dup.map((n) => n.label).join(' · '),
      why: 'Re-typing the same information costs time and introduces errors.',
      investigate: 'Where the information is first captured and whether it can flow on from there.',
      nodeIds: dup.map((n) => n.id),
      level: 'notice',
    });

  // System fragmentation
  const tools = r.structure.systems;
  if (tools.length >= 3)
    out.push({
      id: 'systems',
      title: 'Several disconnected tools',
      what: `The process uses ${tools.length} different tools.`,
      inputs: tools.join(' · '),
      why: 'Information moved between tools by hand is a common source of delay and errors.',
      investigate: 'Which tools hold the same information, and whether they could share it.',
      nodeIds: p.nodes.filter((n) => n.systems.length).map((n) => n.id),
      level: 'notice',
    });

  // Capacity constraints (only with reliable capacity inputs and a volume)
  const vol = p.settings.monthlyVolume;
  if (vol !== null && vol > 0) {
    for (const n of p.nodes) {
      if (!n.capacityPerDay || n.capacityPerDay <= 0) continue;
      const c = r.contributions.get(n.id);
      if (!c || c.weight === null) continue;
      const demand = (vol * c.weight) / p.settings.workingDaysPerMonth;
      const util = demand / n.capacityPerDay;
      if (util > 1)
        out.push({
          id: `cap-${n.id}`,
          title: 'Capacity constraint (bottleneck)',
          what: `Modelled demand at “${n.label}” is ${demand.toFixed(1)} per day against a capacity of ${n.capacityPerDay} per day.`,
          inputs: `Monthly volume ${vol} × ${c.weight.toFixed(2)} executions ÷ ${p.settings.workingDaysPerMonth} working days; capacity ${n.capacityPerDay}/day.`,
          why: 'When demand exceeds capacity, a queue grows and limits the whole process.',
          investigate: 'Staffing, batching, or whether some of this work can move elsewhere.',
          nodeIds: [n.id],
          level: 'exception',
        });
      else if (util >= 0.85)
        out.push({
          id: `cap-${n.id}`,
          title: 'Close to capacity',
          what: `“${n.label}” is modelled at ${fmtPct(util * 100)} of its daily capacity.`,
          inputs: `Demand ${demand.toFixed(1)}/day; capacity ${n.capacityPerDay}/day.`,
          why: 'Little spare capacity means queues form quickly when volume rises.',
          investigate: 'How volume varies through the month.',
          nodeIds: [n.id],
          level: 'notice',
        });
    }
  }
  return out;
}
