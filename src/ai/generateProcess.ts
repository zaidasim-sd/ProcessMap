import { defaultSettings, edge, makeNode, makeProcess, uid } from '../engine/build';
import { autoLayout } from '../engine/layout';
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
    const node = makeNode(uid('n'), step.type, step.label, deptId, {
      a: step.activeMinutes ?? null,
      au: 'min',
      w: step.waitingHours ?? null,
      wu: 'h',
      e: null,
      role: step.role || '',
      desc: step.description || '',
      sys: step.systems || [],
    });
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
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status}).`);
  }

  const validated = validateGeneratedPayload(data);
  return buildProcessFromGenerated(validated);
}

