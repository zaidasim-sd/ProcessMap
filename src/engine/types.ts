// ProcessMap domain model. Pure data: no presentation styling lives here.

export type NodeType =
  | 'start'
  | 'activity'
  | 'decision'
  | 'approval'
  | 'waiting'
  | 'document'
  | 'system'
  | 'external'
  | 'end'
  | 'annotation';

export type TimeUnit = 'min' | 'h' | 'd'; // d = business day

/** A duration entered by the user. value === null means "unknown" (not zero). */
export interface Duration {
  value: number | null;
  unit: TimeUnit;
}

export type WorkMode = 'manual' | 'system-assisted' | 'automated';

export const SYSTEM_OPTIONS = [
  'Manual paperwork',
  'Excel',
  'WhatsApp',
  'Email',
  'ERP',
  'CRM',
  'Accounting software',
  'Custom application',
  'External portal',
  'Other',
] as const;

export const IMPROVEMENT_TAGS: { id: string; label: string }[] = [
  { id: 'repetitive-entry', label: 'Repetitive data entry' },
  { id: 'manual-verification', label: 'Manual verification' },
  { id: 'duplicate-records', label: 'Duplicate records' },
  { id: 'approval-delay', label: 'Approval delays' },
  { id: 'handoff', label: 'Information handoffs' },
  { id: 'visibility', label: 'Lack of visibility' },
  { id: 'rework', label: 'Rework' },
  { id: 'automation', label: 'Potential automation' },
  { id: 'integration', label: 'Integration opportunity' },
];

export interface ProcessNode {
  id: string;
  type: NodeType;
  label: string;
  description?: string;
  position: { x: number; y: number };
  departmentId?: string | null;
  role?: string;
  reference?: string;
  active: Duration;
  waiting: Duration;
  /** Number of people doing the active work. null = unknown. */
  employees: number | null;
  /** Hourly labour cost override. null = use department / process default. */
  hourlyRate: number | null;
  /** Other direct cost per execution (fees, materials, courier...). null = unknown. */
  otherCost: number | null;
  /** Employees occupied while waiting (rare; default false). */
  occupiedWhileWaiting?: boolean;
  errorRate: number | null; // % informational
  reworkProbability: number | null; // %
  reworkDuration: Duration;
  capacityPerDay: number | null;
  systems: string[];
  tags: string[];
  mode: WorkMode;
  meta?: Record<string, string>;
  /** Provenance for AI authored information. Unknown values remain null. */
  ai?: { estimated: boolean; source?: string; pending?: boolean };
}

export interface ProcessEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  /** Branch probability in % (only meaningful on decision outputs and loop-backs). */
  probability?: number | null;
  /** Maximum repeat iterations for a loop-back connection. */
  maxIterations?: number | null;
}

export interface Department {
  id: string;
  name: string;
  hourlyRate: number | null;
  collapsed?: boolean;
}

export interface ProcessSettings {
  currency: string; // ISO code or 'CUSTOM'
  customCurrencySymbol?: string;
  workingHoursPerDay: number;
  workingDaysPerMonth: number;
  monthlyVolume: number | null;
  defaultHourlyRate: number | null;
  periodMonths: number; // for "annual" cost, default 12
  layout: 'horizontal' | 'vertical';
  swimlanes: boolean;
}

export interface FinanceInputs {
  implementation: number | null;
  development: number | null;
  integration: number | null;
  training: number | null;
  migration: number | null;
  software: number | null; // recurring monthly
  hosting: number | null;
  maintenance: number | null;
  otherRecurring: number | null;
  otherBenefits: number | null; // monthly, explicitly entered
  volume: number | null; // expected monthly volume override
  realization: number | null; // % of labour value realised as cash
}

export interface ScenarioDef {
  id: 'conservative' | 'base' | 'optimistic';
  defined: boolean;
  volume: number | null;
  labourRateChange: number; // %
  processingTimeChange: number; // % applied to proposed active time
  waitingTimeChange: number; // % applied to proposed waiting time
  reworkChange: number; // percentage points on proposed rework probability
  adoption: number; // % of the modelled improvement adopted
  implementationCost: number | null;
  recurringCost: number | null;
  realization: number | null;
}

export interface Process {
  id: string;
  name: string;
  description?: string;
  purpose?: string;
  scope?: string;
  category?: string;
  variant: 'current' | 'proposed';
  /** For a proposed process: the current process it was duplicated from. */
  baseId?: string | null;
  /** For a current process: its proposed counterpart. */
  proposedId?: string | null;
  version: number;
  nodes: ProcessNode[];
  edges: ProcessEdge[];
  departments: Department[];
  settings: ProcessSettings;
  finance?: FinanceInputs;
  scenarios?: ScenarioDef[];
  docNotes?: Record<string, string>;
  visibility: 'private' | 'shared-readonly' | 'shared-edit';
  isDemo?: boolean;
  archived?: boolean;
  aiDraft?: { questions: string[]; createdAt: number };
  updatedAt: number;
  createdAt: number;
}

export const WORK_TYPES: NodeType[] = [
  'activity',
  'decision',
  'approval',
  'waiting',
  'document',
  'system',
  'external',
];

export const NODE_TYPE_LABEL: Record<NodeType, string> = {
  start: 'Start',
  activity: 'Activity',
  decision: 'Decision',
  approval: 'Approval',
  waiting: 'Waiting',
  document: 'Document',
  system: 'System',
  external: 'External party',
  end: 'End',
  annotation: 'Note',
};
