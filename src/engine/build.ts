import type { Department, Duration, NodeType, Process, ProcessEdge, ProcessNode, ProcessSettings, WorkMode } from './types';

let counter = 0;
export const uid = (prefix = 'n') => `${prefix}-${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export interface NodeSpec {
  a?: number | null; // active minutes (or unit given in au)
  au?: Duration['unit'];
  w?: number | null; // waiting (default unit hours)
  wu?: Duration['unit'];
  e?: number | null; // employees
  r?: number | null; // hourly rate override
  oc?: number | null; // other direct cost
  rp?: number | null; // rework probability
  rd?: number | null; // rework duration minutes
  cap?: number | null;
  sys?: string[];
  tags?: string[];
  mode?: WorkMode;
  role?: string;
  desc?: string;
  err?: number | null;
}

export function makeNode(id: string, type: NodeType, label: string, dept: string | null, s: NodeSpec = {}, position = { x: 0, y: 0 }): ProcessNode {
  const isWork = !['start', 'end', 'annotation'].includes(type);
  return {
    id,
    type,
    label,
    description: s.desc ?? '',
    position,
    departmentId: dept,
    role: s.role ?? '',
    reference: '',
    active: { value: s.a ?? (isWork && type !== 'waiting' && type !== 'external' && type !== 'decision' ? null : null), unit: s.au ?? 'min' },
    waiting: { value: s.w ?? null, unit: s.wu ?? 'h' },
    employees: s.e === undefined ? (isWork ? 1 : null) : s.e,
    hourlyRate: s.r ?? null,
    otherCost: s.oc ?? null,
    errorRate: s.err ?? null,
    reworkProbability: s.rp ?? null,
    reworkDuration: { value: s.rd ?? null, unit: 'min' },
    capacityPerDay: s.cap ?? null,
    systems: s.sys ?? [],
    tags: s.tags ?? [],
    mode: s.mode ?? (type === 'system' ? 'automated' : 'manual'),
  };
}

export const edge = (source: string, target: string, label?: string, probability?: number | null, maxIterations?: number | null): ProcessEdge => ({
  id: `e_${source}_${target}`,
  source,
  target,
  label,
  probability: probability ?? null,
  maxIterations: maxIterations ?? null,
});

export const defaultSettings = (o: Partial<ProcessSettings> = {}): ProcessSettings => ({
  currency: 'USD',
  workingHoursPerDay: 8,
  workingDaysPerMonth: 21,
  monthlyVolume: null,
  defaultHourlyRate: null,
  periodMonths: 12,
  layout: 'horizontal',
  swimlanes: false,
  ...o,
});

export function makeProcess(o: Partial<Process> & { name: string; nodes: ProcessNode[]; edges: ProcessEdge[]; departments?: Department[] }): Process {
  const now = Date.now();
  return {
    id: o.id ?? uid('p'),
    variant: 'current',
    version: 1,
    visibility: 'private',
    createdAt: now,
    updatedAt: now,
    departments: [],
    settings: defaultSettings(),
    ...o,
  } as Process;
}
