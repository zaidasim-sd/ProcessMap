import { defaultSettings, edge, makeNode, makeProcess, uid } from '../engine/build';
import { autoLayout, NODE_SIZE } from '../engine/layout';
import type { NodeType, Process, ProcessEdge, ProcessNode } from '../engine/types';

export interface GeneratedStep {
  id: string;
  type: Exclude<NodeType, 'start' | 'end' | 'annotation'>;
  label: string;
  description?: string;
  department?: string | null;
  role?: string;
  activeMinutes?: number | null;
  waitingHours?: number | null;
  systems?: string[];
}

export interface GeneratedConnection {
  sourceStepId: string;
  targetStepId: string;
  label?: string;
}

export interface GeneratedProcessPayload {
  name: string;
  steps: GeneratedStep[];
  connections: GeneratedConnection[];
  summary?: string;
}

const VALID_TYPES = new Set(['activity', 'decision', 'approval', 'waiting', 'document', 'system', 'external']);

export function validateGeneratedPayload(raw: unknown): GeneratedProcessPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid AI response format.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.steps) || obj.steps.length === 0) {
    throw new Error('No process steps were returned.');
  }
  const ids = new Set<string>();
  const steps: GeneratedStep[] = [];
  for (const item of obj.steps) {
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const id = typeof s.id === 'string' ? s.id.trim() : '';
    const label = typeof s.label === 'string' ? s.label.trim() : '';
    if (!id || !label || ids.has(id)) continue;
    ids.add(id);
    const type = typeof s.type === 'string' && VALID_TYPES.has(s.type)
      ? (s.type as GeneratedStep['type'])
      : 'activity';
    steps.push({
      id,
      type,
      label,
      description: typeof s.description === 'string' ? s.description : '',
      department: typeof s.department === 'string' && s.department.trim() ? s.department.trim() : null,
      role: typeof s.role === 'string' ? s.role : '',
      activeMinutes: typeof s.activeMinutes === 'number' && s.activeMinutes >= 0 ? s.activeMinutes : null,
      waitingHours: typeof s.waitingHours === 'number' && s.waitingHours >= 0 ? s.waitingHours : null,
      systems: Array.isArray(s.systems) ? s.systems.filter((x): x is string => typeof x === 'string') : [],
    });
  }
  if (steps.length === 0) {
    throw new Error('No valid process steps were returned.');
  }
  const connections: GeneratedConnection[] = [];
  if (Array.isArray(obj.connections)) {
    for (const item of obj.connections) {
      if (!item || typeof item !== 'object') continue;
      const c = item as Record<string, unknown>;
      if (typeof c.sourceStepId !== 'string' || typeof c.targetStepId !== 'string') continue;
      if (!ids.has(c.sourceStepId) || !ids.has(c.targetStepId) || c.sourceStepId === c.targetStepId) continue;
      connections.push({
        sourceStepId: c.sourceStepId,
        targetStepId: c.targetStepId,
        label: typeof c.label === 'string' && c.label.trim() ? c.label.trim() : undefined,
      });
    }
  }
  return {
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : 'AI Process Map',
    steps,
    connections,
    summary: typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 500) : undefined,
  };
}

export function buildProcessFromGenerated(payload: GeneratedProcessPayload): Process {
  const nodes: ProcessNode[] = [];
  const edges: ProcessEdge[] = [];
  const idMap = new Map<string, string>();
  const deptMap = new Map<string, string>();

  const getDeptId = (name: string | null | undefined): string | null => {
    if (!name) return null;
    const key = name.trim().toLowerCase();
    if (!deptMap.has(key)) deptMap.set(key, uid('d'));
    return deptMap.get(key)!;
  };

  const start = makeNode(uid('n'), 'start', 'Start', null, { e: null });
  nodes.push(start);

  for (const step of payload.steps) {
    const deptId = getDeptId(step.department);
    const node = { ...makeNode(uid('n'), step.type, step.label, deptId, {
      a: step.activeMinutes ?? null,
      au: 'min',
      w: step.waitingHours ?? null,
      wu: 'h',
      e: null,
      role: step.role || '',
      desc: step.description || '',
      sys: step.systems || [],
    }), meta: { aiSuggested: 'true' } };
    nodes.push(node);
    idMap.set(step.id, node.id);
  }

  const pushEdge = (source: string, target: string, label?: string) => {
    if (source === target || edges.some((e) => e.source === source && e.target === target)) return;
    edges.push({ ...edge(source, target, label), id: uid('e') });
  };

  for (const conn of payload.connections) {
    const src = idMap.get(conn.sourceStepId);
    const tgt = idMap.get(conn.targetStepId);
    if (src && tgt) pushEdge(src, tgt, conn.label);
  }

  if (edges.length === 0 && payload.steps.length > 0) {
    for (let i = 0; i < payload.steps.length - 1; i++) {
      pushEdge(idMap.get(payload.steps[i].id)!, idMap.get(payload.steps[i + 1].id)!);
    }
  }

  const targets = new Set(edges.map((e) => e.target));
  const firstStep = payload.steps.find((s) => !targets.has(idMap.get(s.id)!)) || payload.steps[0];
  if (firstStep) pushEdge(start.id, idMap.get(firstStep.id)!);

  const end = makeNode(uid('n'), 'end', 'End', null, { e: null });
  nodes.push(end);

  const outgoing = new Set(edges.map((e) => e.source));
  for (const node of nodes) {
    if (!['start', 'end', 'annotation'].includes(node.type) && !outgoing.has(node.id)) {
      pushEdge(node.id, end.id);
    }
  }

  const departments = [...deptMap.entries()].map(([name, id]) => ({ id, name, hourlyRate: null }));
  const process = makeProcess({
    name: payload.name,
    nodes,
    edges,
    departments,
    settings: defaultSettings(),
    visibility: 'private',
    isDemo: false,
  });

  return autoLayout(process);
}

export async function generateProcessFromWords(description: string): Promise<Process> {
  const res = await fetch('/.netlify/functions/generate-process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ description }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : "We couldn't reach the AI service right now. Please try again in a moment.");
  }

  const validated = validateGeneratedPayload(data);
  return buildProcessFromGenerated(validated);
}

/** Create a reviewable AI proposal while preserving the user's existing process data. */
export async function proposeProcessEdit(current: Process, instruction: string): Promise<GeneratedProcessPayload> {
  const map = {
    name: current.name,
    steps: current.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).map((n) => ({
      id: n.id, type: n.type, label: n.label, description: n.description || '',
      department: current.departments.find((d) => d.id === n.departmentId)?.name || null,
      role: n.role || '', activeMinutes: n.active.value === null ? null : n.active.unit === 'min' ? n.active.value : n.active.unit === 'h' ? n.active.value * 60 : n.active.value * current.settings.workingHoursPerDay * 60,
      waitingHours: n.waiting.value === null ? null : n.waiting.unit === 'h' ? n.waiting.value : n.waiting.unit === 'min' ? n.waiting.value / 60 : n.waiting.value * current.settings.workingHoursPerDay,
      systems: n.systems,
    })),
    connections: current.edges.filter((e) => current.nodes.some((n) => n.id === e.source && !['start', 'end', 'annotation'].includes(n.type)) && current.nodes.some((n) => n.id === e.target && !['start', 'end', 'annotation'].includes(n.type))).map((e) => ({ sourceStepId: e.source, targetStepId: e.target, label: e.label })),
  };
  const res = await fetch('/.netlify/functions/generate-process', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'edit', description: instruction, process: map }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`);
  return validateGeneratedPayload(data);
}

export function buildEditedProcess(current: Process, payload: GeneratedProcessPayload, instruction = ''): Process {
  const hadWorkConnections = current.edges.some((e) => current.nodes.some((n) => n.id === e.source && !['start', 'end', 'annotation'].includes(n.type)) && current.nodes.some((n) => n.id === e.target && !['start', 'end', 'annotation'].includes(n.type)));
  if (hadWorkConnections && payload.steps.length > 1 && payload.connections.length === 0) {
    throw new Error('The AI suggestion did not include valid connections, so your saved process was left unchanged. Please try a more specific instruction.');
  }
  const existing = new Map(current.nodes.map((n) => [n.id, n]));
  const removalRequested = /\b(remove|delete|drop|eliminate|take\s+out)\b/i.test(instruction);
  const instructionLower = instruction.toLowerCase();
  const removalMatches = removalRequested ? current.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type) && n.label.trim() && instructionLower.includes(n.label.toLowerCase())) : [];
  const omittedSteps = current.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type) && !payload.steps.some((step) => step.id === n.id));
  if (removalRequested && omittedSteps.length > 0 && removalMatches.length === 0) {
    throw new Error('Please name the step you want to remove so the correct part of the map stays clear.');
  }
  if (removalMatches.length > 1 && removalMatches.some((n) => !payload.steps.some((step) => step.id === n.id))) {
    throw new Error('More than one step matches that name. Please mention its department or nearby step so the correct one can be removed.');
  }
  const removalTargets = new Set(removalMatches.length === 1 ? [removalMatches[0].id] : []);
  const departments = [...current.departments];
  const deptByName = new Map(departments.map((d) => [d.name.toLowerCase(), d.id]));
  const getDeptId = (name?: string | null) => {
    if (!name?.trim()) return null;
    const key = name.trim().toLowerCase();
    let id = deptByName.get(key);
    if (!id) { id = uid('d'); deptByName.set(key, id); departments.push({ id, name: name.trim(), hourlyRate: null }); }
    return id;
  };
  const keepSpecial = current.nodes.filter((n) => ['start', 'end', 'annotation'].includes(n.type));
  const returnedIds = new Set(payload.steps.map((s) => s.id));
  const returnedSteps = [...payload.steps];
  for (const old of current.nodes) {
    if (['start', 'end', 'annotation'].includes(old.type) || returnedIds.has(old.id) || removalTargets.has(old.id)) continue;
    returnedSteps.push({ id: old.id, type: old.type as GeneratedStep['type'], label: old.label, description: old.description, department: old.departmentId ? current.departments.find((d) => d.id === old.departmentId)?.name : null, role: old.role, systems: old.systems });
  }
  const nodes: ProcessNode[] = returnedSteps.map((step, i) => {
    const old = existing.get(step.id);
    const oldDeptName = old?.departmentId ? departments.find((d) => d.id === old.departmentId)?.name || null : null;
    const oldActiveMinutes = old ? old.active.value === null ? null : old.active.unit === 'min' ? old.active.value : old.active.unit === 'h' ? old.active.value * 60 : old.active.value * current.settings.workingHoursPerDay * 60 : null;
    const oldWaitingHours = old ? old.waiting.value === null ? null : old.waiting.unit === 'h' ? old.waiting.value : old.waiting.unit === 'min' ? old.waiting.value / 60 : old.waiting.value * current.settings.workingHoursPerDay : null;
    const changed = !old || old.label !== step.label || old.type !== step.type || old.description !== step.description || old.role !== step.role || oldDeptName !== (step.department || null) || (step.activeMinutes != null && oldActiveMinutes !== step.activeMinutes) || (step.waitingHours != null && oldWaitingHours !== step.waitingHours) || (!!step.systems?.length && JSON.stringify(step.systems) !== JSON.stringify(old.systems));
    const node = old ? { ...old, type: step.type, label: step.label, description: step.description || '', role: step.role || '', departmentId: getDeptId(step.department) ?? old.departmentId ?? null,
      active: step.activeMinutes === null || step.activeMinutes === undefined ? old.active : { value: step.activeMinutes, unit: 'min' as const },
      waiting: step.waitingHours === null || step.waitingHours === undefined ? old.waiting : { value: step.waitingHours, unit: 'h' as const },
      systems: step.systems?.length ? step.systems : old.systems,
      meta: changed ? { ...old.meta, aiSuggested: 'true' } : old.meta,
    } : { ...makeNode(uid('n'), step.type, step.label, getDeptId(step.department), { a: step.activeMinutes ?? null, au: 'min', w: step.waitingHours ?? null, wu: 'h', e: null, role: step.role || '', desc: step.description || '', sys: step.systems ?? [] }, { x: (i % 4) * 240, y: Math.floor(i / 4) * 150 }), meta: { aiSuggested: 'true' } };
    return node;
  });
  const allNodes = [...keepSpecial, ...nodes];
  const idMap = new Map(returnedSteps.map((s, i) => [s.id, nodes[i].id]));
  const edges: ProcessEdge[] = [];
  const add = (source: string, target: string, label?: string) => {
    if (source === target || edges.some((e) => e.source === source && e.target === target)) return;
    const prev = current.edges.find((e) => e.source === source && e.target === target);
    edges.push(prev ? { ...prev, label: label ?? prev.label } : { ...edge(source, target, label), id: uid('e') });
  };
  const connectionChangeRequested = /\b(connect|disconnect|reconnect|rearrange|reorder|branch|route|after|before|insert|move|remove|delete|drop|eliminate)\b/i.test(instruction);
  if (payload.connections.length === 0 && !connectionChangeRequested) {
    for (const e of current.edges) if (nodes.some((n) => n.id === e.source) && nodes.some((n) => n.id === e.target)) edges.push(e);
  }
  for (const c of payload.connections) { const source = idMap.get(c.sourceStepId); const target = idMap.get(c.targetStepId); if (source && target) add(source, target, c.label); }
  const entryIds = nodes.filter((n) => !edges.some((e) => e.target === n.id)).map((n) => n.id);
  const start = keepSpecial.find((n) => n.type === 'start');
  const end = keepSpecial.find((n) => n.type === 'end');
  if (start) for (const id of entryIds) add(start.id, id);
  const exits = nodes.filter((n) => !edges.some((e) => e.source === n.id));
  if (end) for (const n of exits) add(n.id, end.id);
  const retainedAnnotationEdges = current.edges.filter((e) => keepSpecial.some((n) => n.id === e.source || n.id === e.target) && allNodes.some((n) => n.id === e.source) && allNodes.some((n) => n.id === e.target));
  for (const e of retainedAnnotationEdges) if (!edges.some((x) => x.source === e.source && x.target === e.target)) edges.push(e);
  const nameChangeRequested = /\b(rename|name\s+the\s+process|change\s+(?:the\s+)?process\s+name)\b/i.test(instruction);
  const next = { ...current, name: nameChangeRequested ? payload.name || current.name : current.name, nodes: allNodes, edges, departments };
  const laidOut = autoLayout(next);
  const originalById = new Map(current.nodes.map((n) => [n.id, n]));
  const placed: ProcessNode[] = [];
  for (const node of laidOut.nodes) {
    const old = originalById.get(node.id);
    if (old) { placed.push({ ...node, position: old.position }); continue; }
    const size = NODE_SIZE[node.type];
    let position = node.position;
    const overlaps = (pos: ProcessNode['position']) => placed.some((other) => {
      const otherSize = NODE_SIZE[other.type];
      return pos.x < other.position.x + otherSize.w + 20 && pos.x + size.w + 20 > other.position.x && pos.y < other.position.y + otherSize.h + 20 && pos.y + size.h + 20 > other.position.y;
    });
    for (let tries = 0; tries < 80 && overlaps(position); tries++) position = { x: position.x + (current.settings.layout === 'horizontal' ? size.w + 36 : 0), y: position.y + (current.settings.layout === 'vertical' ? size.h + 36 : 0) };
    placed.push({ ...node, position });
  }
  return { ...laidOut, nodes: placed };
}

