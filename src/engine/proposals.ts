import { edge, makeNode, uid, type NodeSpec } from './build';
import type { Department, Duration, NodeType, Process, ProcessEdge, ProcessNode } from './types';
import { NODE_SIZE } from './layout';

export type ProposalKind =
  | { id: string; kind: 'add_step'; type: Exclude<NodeType, 'start' | 'end' | 'annotation'>; label: string; description?: string; afterNodeId?: string; department?: string | null; role?: string | null; employees?: number | null; hourlyRate?: number | null; active?: Duration; waiting?: Duration; systems?: string[] }
  | { id: string; kind: 'remove_step'; nodeId: string }
  | { id: string; kind: 'update_step'; nodeId: string; label?: string; description?: string; employees?: number | null; hourlyRate?: number | null }
  | { id: string; kind: 'set_time'; nodeId: string; field: 'active' | 'waiting'; value: number | null; unit: Duration['unit'] }
  | { id: string; kind: 'set_owner'; nodeId: string; role?: string | null; department?: string | null; employees?: number | null; hourlyRate?: number | null }
  | { id: string; kind: 'add_connection'; source: string; target: string; label?: string }
  | { id: string; kind: 'remove_connection'; edgeId: string };

export interface ProposalRejection { proposal: ProposalKind; reason: string }
export interface ProposalResult {
  process: Process;
  accepted: { proposal: ProposalKind; affectedNodeIds: string[] }[];
  rejected: ProposalRejection[];
}

/** Match the editor's validConn rules for one connection. */
export function validProposalConnection(p: Process, source: string, target: string): boolean {
  if (source === target) return false;
  const s = p.nodes.find((n) => n.id === source);
  const t = p.nodes.find((n) => n.id === target);
  if (!s || !t) return false;
  if (s.type === 'end' || t.type === 'start' || s.type === 'annotation' || t.type === 'annotation') return false;
  return !p.edges.some((e) => e.source === source && e.target === target);
}

const validDuration = (d?: Duration) => !d || (d.value === null || (Number.isFinite(d.value) && d.value >= 0));

function applyOne(p: Process, proposal: ProposalKind): { process: Process; affectedNodeIds: string[] } | { reason: string } {
  const node = (id: string) => p.nodes.find((n) => n.id === id);
  switch (proposal.kind) {
    case 'add_step': {
      if (!proposal.label.trim()) return { reason: 'A step needs a name.' };
      if (!validDuration(proposal.active) || !validDuration(proposal.waiting)) return { reason: 'Times must be zero or greater, or left unknown.' };
      if (proposal.afterNodeId && !node(proposal.afterNodeId)) return { reason: 'The step to add after no longer exists.' };
      const id = uid('n');
      const department = proposal.department?.trim();
      let departments = p.departments;
      let departmentId: string | null = null;
      if (department) {
        const found = departments.find((d) => d.name.toLocaleLowerCase() === department.toLocaleLowerCase());
        if (found) departmentId = found.id;
        else {
          const d: Department = { id: uid('d'), name: department, hourlyRate: null };
          departments = [...departments, d];
          departmentId = d.id;
        }
      }
      const spec: NodeSpec = {
        a: proposal.active?.value ?? null, au: proposal.active?.unit,
        w: proposal.waiting?.value ?? null, wu: proposal.waiting?.unit,
        e: proposal.employees ?? null, r: proposal.hourlyRate ?? null, role: proposal.role ?? '', desc: proposal.description ?? '', sys: proposal.systems ?? [],
      };
      const created = makeNode(id, proposal.type, proposal.label.trim(), departmentId, spec);
      const outgoing = proposal.afterNodeId ? p.edges.filter((e) => e.source === proposal.afterNodeId) : [];
      if (outgoing.length > 1) return { reason: 'Choose an explicit branch or path before inserting a step.' };
      const after = outgoing[0];
      const anchor = proposal.afterNodeId ? node(proposal.afterNodeId) : undefined;
      if (anchor && (anchor.type === 'end' || anchor.type === 'annotation')) return { reason: 'A step cannot be added after an end point or note.' };
      if (after) {
        const target = node(after.target);
        if (!target || target.type === 'start' || target.type === 'annotation') return { reason: 'The existing connection cannot accept a new step.' };
      }
      created.position = anchor
        ? p.settings.layout === 'horizontal' ? { x: anchor.position.x + NODE_SIZE[anchor.type].w + 64, y: anchor.position.y } : { x: anchor.position.x, y: anchor.position.y + NODE_SIZE[anchor.type].h + 56 }
        : p.settings.layout === 'horizontal' ? { x: Math.max(0, ...p.nodes.map(n => n.position.x + NODE_SIZE[n.type].w)) + 64, y: 0 } : { x: 0, y: Math.max(0, ...p.nodes.map(n => n.position.y + NODE_SIZE[n.type].h)) + 56 };
      const autoEdge: ProcessEdge[] = proposal.afterNodeId && !after
        ? [edge(proposal.afterNodeId, id)]
        : [];
      const edges = after
        ? p.edges.map((e) => e === after ? { ...e, id: uid('e'), target: id } : e).concat(edge(id, after.target))
        : [...p.edges, ...autoEdge];
      if (autoEdge.some((e) => !validProposalConnection({ ...p, nodes: [...p.nodes, created] }, e.source, e.target))) return { reason: 'The new step cannot be connected at that point.' };
      return { process: { ...p, departments, nodes: [...p.nodes, created], edges }, affectedNodeIds: [id] };
    }
    case 'remove_step': {
      const n = node(proposal.nodeId);
      if (!n) return { reason: 'The step no longer exists.' };
      if (n.type === 'start' || n.type === 'end') return { reason: 'Start and end points cannot be removed by an AI proposal.' };
      return { process: { ...p, nodes: p.nodes.filter((x) => x.id !== n.id), edges: p.edges.filter((e) => e.source !== n.id && e.target !== n.id) }, affectedNodeIds: [n.id] };
    }
    case 'update_step': {
      const n = node(proposal.nodeId);
      if (!n) return { reason: 'The step no longer exists.' };
      if (proposal.label !== undefined && !proposal.label.trim()) return { reason: 'A step name cannot be blank.' };
      if (proposal.label === undefined && proposal.description === undefined && proposal.employees === undefined && proposal.hourlyRate === undefined) return { reason: 'No step changes were provided.' };
      return { process: { ...p, nodes: p.nodes.map((x) => x.id === n.id ? { ...x, ...(proposal.label !== undefined ? { label: proposal.label.trim() } : {}), ...(proposal.description !== undefined ? { description: proposal.description } : {}), ...(proposal.employees !== undefined ? { employees: proposal.employees } : {}), ...(proposal.hourlyRate !== undefined ? { hourlyRate: proposal.hourlyRate } : {}) } : x) }, affectedNodeIds: [n.id] };
    }
    case 'set_time': {
      const n = node(proposal.nodeId);
      if (!n) return { reason: 'The step no longer exists.' };
      if (proposal.value !== null && (!Number.isFinite(proposal.value) || proposal.value < 0)) return { reason: 'Time must be zero or greater, or unknown.' };
      return { process: { ...p, nodes: p.nodes.map((x) => x.id === n.id ? { ...x, [proposal.field]: { value: proposal.value, unit: proposal.unit } } : x) }, affectedNodeIds: [n.id] };
    }
    case 'set_owner': {
      const n = node(proposal.nodeId);
      if (!n) return { reason: 'The step no longer exists.' };
      let departments = p.departments;
      let departmentId: string | null | undefined;
      if (proposal.department !== undefined) {
        const name = proposal.department?.trim();
        if (!name) departmentId = null;
        else {
          const found = departments.find((d) => d.name.toLocaleLowerCase() === name.toLocaleLowerCase());
          if (found) departmentId = found.id;
          else {
            const d: Department = { id: uid('d'), name, hourlyRate: null };
            departments = [...departments, d]; departmentId = d.id;
          }
        }
      }
      return { process: { ...p, departments, nodes: p.nodes.map((x) => x.id === n.id ? { ...x, ...(proposal.role !== undefined ? { role: proposal.role ?? '' } : {}), ...(departmentId !== undefined ? { departmentId } : {}) } : x) }, affectedNodeIds: [n.id] };
    }
    case 'add_connection': {
      if (!validProposalConnection(p, proposal.source, proposal.target)) return { reason: 'The connection is invalid or already exists.' };
      return { process: { ...p, edges: [...p.edges, edge(proposal.source, proposal.target, proposal.label?.trim() || undefined)] }, affectedNodeIds: [proposal.source, proposal.target] };
    }
    case 'remove_connection': {
      const found = p.edges.find((e) => e.id === proposal.edgeId);
      if (!found) return { reason: 'The connection no longer exists.' };
      return { process: { ...p, edges: p.edges.filter((e) => e.id !== found.id) }, affectedNodeIds: [found.source, found.target] };
    }
  }
}

/** Validates each proposal against the graph resulting from earlier valid proposals. */
export function applyProposals(process: Process, proposals: ProposalKind[]): ProposalResult {
  let next = process;
  const accepted: ProposalResult['accepted'] = [];
  const rejected: ProposalRejection[] = [];
  for (const proposal of proposals) {
    const result = applyOne(next, proposal);
    if ('reason' in result) rejected.push({ proposal, reason: result.reason });
    else {
      next = result.process;
      accepted.push({ proposal, affectedNodeIds: result.affectedNodeIds });
    }
  }
  return { process: next, accepted, rejected };
}
