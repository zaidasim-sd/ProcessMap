import type { Process, ProcessEdge, ProcessNode } from './types';

export const EXIT = '__exit__';

export interface GraphInfo {
  nodes: Map<string, ProcessNode>;
  flowNodes: ProcessNode[]; // all except annotations
  starts: ProcessNode[];
  ends: ProcessNode[];
  forwardOut: Map<string, ProcessEdge[]>;
  backOut: Map<string, ProcessEdge[]>;
  incoming: Map<string, ProcessEdge[]>;
  backEdges: ProcessEdge[];
  reachable: Set<string>;
  /** Immediate post-dominator over the forward (acyclic) graph. */
  ipdom: Map<string, string>;
  /** Nodes that cannot reach an end node. */
  deadEnds: Set<string>;
}

/** Build adjacency, detect loop-back edges (DFS from start) and post-dominators. */
export function analyseGraph(p: Process): GraphInfo {
  const nodes = new Map(p.nodes.map((n) => [n.id, n]));
  const flowNodes = p.nodes.filter((n) => n.type !== 'annotation');
  const flowIds = new Set(flowNodes.map((n) => n.id));
  const edges = p.edges.filter((e) => flowIds.has(e.source) && flowIds.has(e.target) && e.source !== e.target);
  const out = new Map<string, ProcessEdge[]>();
  const incoming = new Map<string, ProcessEdge[]>();
  for (const n of flowNodes) {
    out.set(n.id, []);
    incoming.set(n.id, []);
  }
  for (const e of edges) {
    out.get(e.source)!.push(e);
    incoming.get(e.target)!.push(e);
  }
  const starts = flowNodes.filter((n) => n.type === 'start');
  const ends = flowNodes.filter((n) => n.type === 'end');

  // DFS to classify back edges (edges to a node on the current stack).
  const state = new Map<string, 0 | 1 | 2>();
  const back = new Set<string>();
  const reachable = new Set<string>();
  const roots = [...starts, ...flowNodes.filter((n) => (incoming.get(n.id) || []).length === 0 && n.type !== 'start')];
  const visit = (id: string, fromStart: boolean) => {
    // iterative DFS to avoid recursion limits
    const stack: { id: string; i: number }[] = [{ id, i: 0 }];
    state.set(id, 1);
    if (fromStart) reachable.add(id);
    while (stack.length) {
      const top = stack[stack.length - 1];
      const outs = out.get(top.id) || [];
      if (top.i < outs.length) {
        const e = outs[top.i++];
        const s = state.get(e.target) || 0;
        if (s === 1) back.add(e.id);
        else if (s === 0) {
          state.set(e.target, 1);
          if (fromStart) reachable.add(e.target);
          stack.push({ id: e.target, i: 0 });
        } else if (fromStart) reachable.add(e.target);
      } else {
        state.set(top.id, 2);
        stack.pop();
      }
    }
  };
  for (const r of roots) if (!state.get(r.id)) visit(r.id, r.type === 'start');
  for (const n of flowNodes) if (!state.get(n.id)) visit(n.id, false);
  // reachability from start must follow all edges
  const reach = new Set<string>();
  const q = starts.map((s) => s.id);
  while (q.length) {
    const id = q.pop()!;
    if (reach.has(id)) continue;
    reach.add(id);
    for (const e of out.get(id) || []) q.push(e.target);
  }

  const forwardOut = new Map<string, ProcessEdge[]>();
  const backOut = new Map<string, ProcessEdge[]>();
  for (const n of flowNodes) {
    forwardOut.set(n.id, (out.get(n.id) || []).filter((e) => !back.has(e.id)));
    backOut.set(n.id, (out.get(n.id) || []).filter((e) => back.has(e.id)));
  }
  const backEdges = edges.filter((e) => back.has(e.id));

  // Topological order of forward DAG
  const indeg = new Map<string, number>();
  for (const n of flowNodes) indeg.set(n.id, 0);
  for (const n of flowNodes) for (const e of forwardOut.get(n.id)!) indeg.set(e.target, (indeg.get(e.target) || 0) + 1);
  const order: string[] = [];
  const tq = flowNodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  while (tq.length) {
    const id = tq.shift()!;
    order.push(id);
    for (const e of forwardOut.get(id)!) {
      indeg.set(e.target, indeg.get(e.target)! - 1);
      if (indeg.get(e.target) === 0) tq.push(e.target);
    }
  }

  // Post-dominator sets, computed in reverse topological order (DAG => single pass).
  const pdom = new Map<string, Set<string>>();
  pdom.set(EXIT, new Set([EXIT]));
  const deadEnds = new Set<string>();
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    const succ = forwardOut.get(id)!.map((e) => e.target);
    let inter = null as Set<string> | null;
    if (succ.length === 0) inter = new Set([EXIT]);
    else
      for (const s of succ) {
        const ps = pdom.get(s) || new Set([EXIT]);
        inter = inter ? new Set([...inter].filter((x: string) => ps.has(x))) : new Set(ps);
      }
    inter!.add(id);
    pdom.set(id, inter!);
    const n = nodes.get(id)!;
    if (succ.length === 0 && n.type !== 'end') deadEnds.add(id);
  }
  // Immediate post-dominator: the strict post-dominator that is post-dominated by all others,
  // i.e. the one with the largest pdom set.
  const ipdom = new Map<string, string>();
  for (const id of order) {
    const strict = [...pdom.get(id)!].filter((x) => x !== id);
    let best = EXIT;
    let bestSize = -1;
    for (const c of strict) {
      const size = c === EXIT ? 0 : pdom.get(c)!.size;
      if (size > bestSize) {
        best = c;
        bestSize = size;
      }
    }
    ipdom.set(id, best);
  }

  return { nodes, flowNodes, starts, ends, forwardOut, backOut, incoming, backEdges, reachable: reach, ipdom, deadEnds };
}
