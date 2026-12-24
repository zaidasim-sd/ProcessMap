import { Handle, Position, type NodeProps } from '@xyflow/react';
import { memo } from 'react';
import { I } from '../components/Icons';
import type { NodeType, ProcessNode } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import { fmtDurationShort, toMinutes } from '../engine/units';

export interface PNData {
  node: ProcessNode;
  dept?: string;
  hpd: number;
  missing: boolean;
  flagged: boolean;
  highlight: boolean;
  dim: boolean;
  aiSuggested?: boolean;
  [k: string]: unknown;
}

const Handles = () => (
  <>
    <Handle id="l" type="source" position={Position.Left} />
    <Handle id="r" type="source" position={Position.Right} />
    <Handle id="t" type="source" position={Position.Top} />
    <Handle id="b" type="source" position={Position.Bottom} />
  </>
);

const TYPE_ICON: Partial<Record<NodeType, (p: { size?: number }) => JSX.Element>> = {
  activity: I.activity,
  approval: I.approval,
  waiting: I.clock,
  document: I.doc,
  system: I.system,
  external: I.external,
};

function cls(d: PNData, selected: boolean, extra = '') {
  return `pn ${extra} t-${d.node.type}${selected ? ' sel' : ''}${d.highlight ? ' hl' : ''}${d.dim ? ' dim' : ''}${d.aiSuggested ? ' ai-suggested' : ''}`;
}

export const StepNode = memo(({ data, selected }: NodeProps) => {
  const d = data as PNData;
  const n = d.node;
  const Icon = TYPE_ICON[n.type] || I.activity;
  const a = toMinutes(n.active, d.hpd);
  const w = toMinutes(n.waiting, d.hpd);
  return (
    <div className={cls(d, !!selected, 'step')} aria-label={`${NODE_TYPE_LABEL[n.type]}: ${n.label}`}>
      <Handles />
      <div className="pn-head">
        <span className="pn-type" title={NODE_TYPE_LABEL[n.type]}>
          <Icon size={14} />
        </span>
        <span className="pn-label">{n.label || 'Untitled step'}</span>
        {d.aiSuggested && <span className="ai-node-tag" title="AI-suggested step; review details and any estimates">AI</span>}
        {d.flagged && <span className="pn-flag" title="Highlighted in the analysis" aria-label="Has an analysis finding" />}
      </div>
      <div className="pn-meta">
        {d.dept && <span>{d.dept}</span>}
        {a !== null && <span className="num">{fmtDurationShort(a, d.hpd)}</span>}
        {w !== null && w > 0 && <span className="num wait">+{fmtDurationShort(w, d.hpd)} wait</span>}
        {d.missing && <span className="miss">Missing inputs</span>}
      </div>
    </div>
  );
});

export const DecisionNode = memo(({ data, selected }: NodeProps) => {
  const d = data as PNData;
  return (
    <div className={cls(d, !!selected, 'decision')} aria-label={`Decision: ${d.node.label}`}>
      <Handles />
      <div className="diamond" />
      <span className="pn-label">{d.node.label || 'Decision'}</span>
    </div>
  );
});

export const TerminalNode = memo(({ data, selected }: NodeProps) => {
  const d = data as PNData;
  return (
    <div className={cls(d, !!selected, 'terminal')} aria-label={`${d.node.type === 'start' ? 'Start' : 'End'}: ${d.node.label}`}>
      <Handles />
      <span className="pn-label">{d.node.label}</span>
    </div>
  );
});

export const NoteNode = memo(({ data, selected }: NodeProps) => {
  const d = data as PNData;
  return (
    <div className={cls(d, !!selected, 'note')} aria-label={`Note: ${d.node.label}`}>
      <span>{d.node.label || 'Note'}</span>
    </div>
  );
});

export interface LaneData {
  name: string;
  count: number;
  collapsed: boolean;
  horizontal: boolean;
  onToggle: () => void;
  [k: string]: unknown;
}

export const LaneNode = memo(({ data }: NodeProps) => {
  const d = data as LaneData;
  return (
    <div className={`lane${d.horizontal ? ' h' : ' v'}${d.collapsed ? ' collapsed' : ''}`}>
      <div className="lane-head nodrag nopan">
        <button className="lane-toggle" onClick={d.onToggle} aria-label={`${d.collapsed ? 'Expand' : 'Collapse'} ${d.name}`} aria-expanded={!d.collapsed}>
          <I.chevronDown size={14} />
        </button>
        <span>{d.name}</span>
        {d.collapsed && <small>{d.count} hidden</small>}
      </div>
    </div>
  );
});

export const nodeTypes = { step: StepNode, decision: DecisionNode, terminal: TerminalNode, note: NoteNode, lane: LaneNode };

export const rfType = (t: NodeType) => (t === 'decision' ? 'decision' : t === 'start' || t === 'end' ? 'terminal' : t === 'annotation' ? 'note' : 'step');
