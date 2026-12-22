import { analyseGraph } from './graph';
import type { NodeType, Process } from './types';

export const NODE_SIZE: Record<NodeType, { w: number; h: number }> = {
  start: { w: 152, h: 44 },
  end: { w: 152, h: 44 },
  activity: { w: 196, h: 72 },
  approval: { w: 196, h: 72 },
  waiting: { w: 196, h: 72 },
  document: { w: 196, h: 72 },
  system: { w: 196, h: 72 },
  external: { w: 196, h: 72 },
  decision: { w: 112, h: 112 },
  annotation: { w: 200, h: 64 },
};

export const COL = 260;
export const LANE = 184;
export const LANE_HEADER = 132; // width (horizontal) of the lane label column

/** Simple layered layout (longest path from start). Swimlanes place nodes in their department's band. */
export function autoLayout(p: Process): Process {
  const g = analyseGraph(p);
  const layer = new Map<string, number>();
  // topological longest-path layering on forward edges
  const indeg = new Map<string, number>();
  for (const n of g.flowNodes) indeg.set(n.id, 0);
  for (const n of g.flowNodes) for (const e of g.forwardOut.get(n.id)!) indeg.set(e.target, indeg.get(e.target)! + 1);
  const q = g.flowNodes.filter((n) => indeg.get(n.id) === 0).sort((a, b) => (a.type === 'start' ? -1 : b.type === 'start' ? 1 : 0)).map((n) => n.id);
  for (const id of q) layer.set(id, 0);
  while (q.length) {
    const id = q.shift()!;
    for (const e of g.forwardOut.get(id)!) {
      layer.set(e.target, Math.max(layer.get(e.target) ?? 0, (layer.get(id) ?? 0) + 1));
      indeg.set(e.target, indeg.get(e.target)! - 1);
      if (indeg.get(e.target) === 0) q.push(e.target);
    }
  }
  const horizontal = p.settings.layout === 'horizontal';
  const lanes = p.settings.swimlanes && p.departments.length > 0;
  const laneIdx = new Map(p.departments.map((d, i) => [d.id, i]));

  // Resolve lane for nodes without a department (start/end): follow a neighbour.
  const laneOf = (id: string): number => {
    const n = g.nodes.get(id)!;
    if (n.departmentId && laneIdx.has(n.departmentId)) return laneIdx.get(n.departmentId)!;
    const nb = [...(g.forwardOut.get(id) || []).map((e) => e.target), ...(g.incoming.get(id) || []).map((e) => e.source)];
    for (const x of nb) {
      const m = g.nodes.get(x)!;
      if (m.departmentId && laneIdx.has(m.departmentId)) return laneIdx.get(m.departmentId)!;
    }
    return 0;
  };

  const slots = new Map<string, number>(); // key layer|lane -> count
  const byLayer = new Map<number, string[]>();
  for (const n of g.flowNodes) {
    const l = layer.get(n.id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l)!.push(n.id);
  }
  const pos = new Map<string, { x: number; y: number }>();
  for (const [l, ids] of byLayer) {
    ids.forEach((id, i) => {
      const n = g.nodes.get(id)!;
      const sz = NODE_SIZE[n.type];
      let main = (lanes ? LANE_HEADER + 40 : 0) + l * COL + (COL - sz.w) / 2;
      let cross: number;
      if (lanes) {
        const li = laneOf(id);
        const k = `${l}|${li}`;
        const c = slots.get(k) ?? 0;
        slots.set(k, c + 1);
        const center = li * LANE + LANE / 2 + (c === 0 ? 0 : c % 2 ? 46 : -46);
        if (c > 0) main += c * 24;
        cross = center - sz.h / 2;
      } else {
        const span = 150;
        const center = (i - (ids.length - 1) / 2) * span;
        cross = center - sz.h / 2;
      }
      if (!horizontal) {
        // vertical: swap axes, columns become rows
        const mainV = (lanes ? 56 : 0) + l * 150 + (150 - sz.h) / 2;
        const crossV = lanes ? laneOf(id) * 260 + 130 - sz.w / 2 : (i - (ids.length - 1) / 2) * 250 - sz.w / 2;
        pos.set(id, { x: crossV, y: mainV });
      } else pos.set(id, { x: main, y: cross });
    });
  }
  // annotations keep their place unless never placed
  return {
    ...p,
    nodes: p.nodes.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)),
  };
}

/** Department assignment from a position when swimlanes are on. */
export function laneAt(p: Process, x: number, y: number, h: number, w: number): string | null {
  if (!p.settings.swimlanes || !p.departments.length) return null;
  const horizontal = p.settings.layout === 'horizontal';
  const c = horizontal ? y + h / 2 : x + w / 2;
  const size = horizontal ? LANE : 260;
  const i = Math.floor(c / size);
  if (i < 0 || i >= p.departments.length) return null;
  return p.departments[i].id;
}

/** Wrap the layered flow into rows (always left to right) for compact, readable previews. */
export function compactLayout(p: Process, maxCols: number): Process {
  const g = analyseGraph(p);
  const indeg = new Map<string, number>();
  for (const n of g.flowNodes) indeg.set(n.id, 0);
  for (const n of g.flowNodes) for (const e of g.forwardOut.get(n.id)!) indeg.set(e.target, indeg.get(e.target)! + 1);
  const layer = new Map<string, number>();
  const q = g.flowNodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  for (const id of q) layer.set(id, 0);
  while (q.length) {
    const id = q.shift()!;
    for (const e of g.forwardOut.get(id)!) {
      layer.set(e.target, Math.max(layer.get(e.target) ?? 0, (layer.get(id) ?? 0) + 1));
      indeg.set(e.target, indeg.get(e.target)! - 1);
      if (indeg.get(e.target) === 0) q.push(e.target);
    }
  }
  const byLayer = new Map<number, string[]>();
  for (const n of g.flowNodes) {
    const l = layer.get(n.id) ?? 0;
    if (!byLayer.has(l)) byLayer.set(l, []);
    byLayer.get(l)!.push(n.id);
  }
  const layers = [...byLayer.keys()].sort((a, b) => a - b);
  const cols = Math.min(maxCols, Math.max(1, Math.ceil(layers.length / Math.ceil(layers.length / maxCols))));
  const C = 236;
  const rowStack = new Map<number, number>();
  for (const l of layers) {
    const r = Math.floor(l / cols);
    rowStack.set(r, Math.max(rowStack.get(r) ?? 1, byLayer.get(l)!.length));
  }
  const rowY = new Map<number, number>();
  let y = 0;
  for (const r of [...rowStack.keys()].sort((a, b) => a - b)) {
    const h = rowStack.get(r)! * 128;
    rowY.set(r, y + h / 2);
    y += h + 96;
  }
  const pos = new Map<string, { x: number; y: number }>();
  for (const l of layers) {
    const ids = byLayer.get(l)!;
    const r = Math.floor(l / cols);
    const c = l % cols;
    ids.forEach((id, i) => {
      const n = g.nodes.get(id)!;
      const z = NODE_SIZE[n.type];
      const cy = rowY.get(r)! + (i - (ids.length - 1) / 2) * 128;
      pos.set(id, { x: c * C + (C - z.w) / 2, y: cy - z.h / 2 });
    });
  }
  return {
    ...p,
    settings: { ...p.settings, swimlanes: false, layout: 'horizontal' },
    nodes: p.nodes.filter((n) => pos.has(n.id)).map((n) => ({ ...n, position: pos.get(n.id)! })),
  };
}
