import {
  applyNodeChanges,
  Background,
  BackgroundVariant,
  ConnectionMode,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useViewport,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type EdgeChange,
  type IsValidConnection,
} from '@xyflow/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { track } from '../analytics';
import { edgeSides } from '../components/Diagram';
import { I } from '../components/Icons';
import { ProcessShell } from '../components/ProcessShell';
import { Modal, toast } from '../components/ui';
import { makeNode, uid } from '../engine/build';
import { autoLayout, laneAt, LANE, LANE_HEADER, NODE_SIZE } from '../engine/layout';
import type { NodeType, Process, ProcessEdge, ProcessNode } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import { checkpoint, redo, takeFocus, undo, updateProcess, useStore } from '../store';
import { useAnalysis } from '../useAnalysis';
import { nextDecisionOutcome } from '../engine/validate';
import { AnalysisPanel } from './AnalysisPanel';
import { ListView } from './ListView';
import { nodeTypes, rfType, type LaneData, type PNData } from './nodes';
import { Onboarding } from './Onboarding';
import { EdgeProperties, MultiProperties, NodeProperties, ProcessProperties } from './Properties';
import { AiEditPanel } from './AiEditPanel';
import { takeProcessProposal } from '../ai/pendingProposal';

type Tool = 'select' | 'pan' | 'connect';
type Sel = { nodes: string[]; edges: string[] };

const DEFAULT_LABEL: Record<NodeType, string> = {
  start: 'Start',
  end: 'End',
  activity: 'New activity',
  decision: 'Decision?',
  approval: 'Approval',
  waiting: 'Waiting period',
  document: 'Document',
  system: 'System step',
  external: 'External party',
  annotation: 'Add a note',
};

const ADD_TYPES: NodeType[] = ['activity', 'approval', 'waiting', 'document', 'system', 'external'];

function useNarrow() {
  const q = '(max-width: 760px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setN(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return n;
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const snap = (v: number) => Math.round(v / 16) * 16;

function Editor({ p: savedProcess, initialProposal }: { p: Process; initialProposal?: { process: Process; summary: string } }) {
  const [proposal, setProposal] = useState<Process | null>(() => initialProposal?.process || null);
  const [proposalSummary, setProposalSummary] = useState(initialProposal?.summary || '');
  const p = proposal || savedProcess;
  const a = useAnalysis(p)!;
  const rf = useReactFlow();
  const narrow = useNarrow();
  const onboardingDone = useStore((s) => s.prefs.onboardingDone);
  const [tool, setTool] = useState<Tool>('select');
  const [sel, setSel] = useState<Sel>({ nodes: [], edges: [] });
  const [panel, setPanel] = useState<{ open: boolean; tab: 'properties' | 'analysis' | 'assistant' }>({ open: !narrow, tab: 'assistant' });
  const [mode, setMode] = useState<'diagram' | 'list'>('diagram');
  const [hl, setHl] = useState<{ ids: Set<string>; key: string | null }>({ ids: new Set(), key: null });
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [tour, setTour] = useState(!onboardingDone);
  const [keysOpen, setKeysOpen] = useState(false);
  const [decisionPrompt, setDecisionPrompt] = useState(false);
  const [decisionQ, setDecisionQ] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const horizontal = p.settings.layout === 'horizontal';
  const lanesOn = p.settings.swimlanes && p.departments.length > 0;

  // Drop selection that no longer exists (after undo or delete)
  useEffect(() => {
    const ids = new Set(p.nodes.map((n) => n.id));
    const eids = new Set(p.edges.map((e) => e.id));
    setSel((s) => {
      const n = s.nodes.filter((x) => ids.has(x));
      const e = s.edges.filter((x) => eids.has(x));
      return n.length === s.nodes.length && e.length === s.edges.length ? s : { nodes: n, edges: e };
    });
  }, [p.nodes, p.edges]);

  useEffect(() => {
    if (proposal) { setPanel({ open: true, tab: 'assistant' }); setSel({ nodes: [], edges: [] }); setTool('pan'); setMode('diagram'); }
  }, [proposal]);

  const flagged = useMemo(() => new Set(a.findings.flatMap((f) => f.nodeIds)), [a.findings]);
  const collapsed = useMemo(() => new Set(lanesOn ? p.departments.filter((d) => d.collapsed).map((d) => d.id) : []), [p.departments, lanesOn]);

  const buildNodes = useCallback(
    (prev: Node[]): Node[] => {
      const prevMap = new Map(prev.map((n) => [n.id, n]));
      const dn = new Map(p.departments.map((d) => [d.id, d.name]));
      const out: Node[] = [];
      if (lanesOn) {
        let minX = Infinity,
          maxX = -Infinity,
          minY = Infinity,
          maxY = -Infinity;
        for (const n of p.nodes) {
          const z = NODE_SIZE[n.type];
          minX = Math.min(minX, n.position.x);
          maxX = Math.max(maxX, n.position.x + z.w);
          minY = Math.min(minY, n.position.y);
          maxY = Math.max(maxY, n.position.y + z.h);
        }
        if (!p.nodes.length) {
          minX = minY = 0;
          maxX = 800;
          maxY = 600;
        }
        p.departments.forEach((d, i) => {
          const count = p.nodes.filter((n) => n.departmentId === d.id).length;
          const data: LaneData = {
            name: d.name,
            count,
            collapsed: !!d.collapsed,
            horizontal,
            onToggle: () => updateProcess(p.id, (x) => ({ ...x, departments: x.departments.map((y) => (y.id === d.id ? { ...y, collapsed: !y.collapsed } : y)) }), { history: false }),
          };
          if (horizontal) {
            const lx = Math.min(0, minX - LANE_HEADER - 40);
            out.push({ id: `lane-${d.id}`, type: 'lane', position: { x: lx, y: i * LANE }, data, width: maxX - lx + 160, height: LANE, selectable: false, draggable: false, connectable: false, focusable: false, zIndex: -1 });
          } else {
            const ly = Math.min(0, minY - 56);
            out.push({ id: `lane-${d.id}`, type: 'lane', position: { x: i * 260, y: ly }, data, width: 260, height: maxY - ly + 160, selectable: false, draggable: false, connectable: false, focusable: false, zIndex: -1 });
          }
        });
      }
      for (const n of p.nodes) {
        const old = prevMap.get(n.id);
        const z = NODE_SIZE[n.type];
        const data: PNData = {
          node: n,
          dept: n.departmentId ? dn.get(n.departmentId) : undefined,
          hpd: p.settings.workingHoursPerDay,
          missing: a.missingByNode.has(n.id),
          flagged: flagged.has(n.id),
          highlight: hl.ids.has(n.id),
          dim: hl.ids.size > 0 && !hl.ids.has(n.id),
          aiSuggested: n.meta?.aiSuggested === 'true',
        };
        out.push({
          id: n.id,
          type: rfType(n.type),
          position: old?.dragging ? old.position : n.position,
          data,
          width: z.w,
          height: z.h,
          measured: old?.measured,
          dragging: old?.dragging,
          selected: sel.nodes.includes(n.id),
          hidden: !!(n.departmentId && collapsed.has(n.departmentId)),
          zIndex: 1,
          ariaLabel: `${NODE_TYPE_LABEL[n.type]}: ${n.label}`,
        } as Node);
      }
      return out;
    },
    [p, a, flagged, hl, sel.nodes, collapsed, horizontal, lanesOn],
  );

  const [nodes, setNodes] = useState<Node[]>(() => buildNodes([]));
  useEffect(() => setNodes((prev) => buildNodes(prev)), [buildNodes]);

  const back = useMemo(() => new Set(a.r.graph.backEdges.map((e) => e.id)), [a]);
  const edges: Edge[] = useMemo(() => {
    const byId = new Map(p.nodes.map((n) => [n.id, n]));
    return p.edges
      .filter((e) => byId.has(e.source) && byId.has(e.target))
      .map((e) => {
        const s = byId.get(e.source)!;
        const t = byId.get(e.target)!;
        const isBack = back.has(e.id);
        const sides = edgeSides(s, t, horizontal, isBack);
        const selected = sel.edges.includes(e.id);
        const lit = hl.ids.has(e.source) && hl.ids.has(e.target);
        const before = proposal ? savedProcess.edges.find((x) => x.id === e.id) : undefined;
        const aiChanged = !!proposal && (!before || before.label !== e.label || before.source !== e.source || before.target !== e.target);
        const color = selected ? '#294C3D' : aiChanged ? '#147C56' : lit ? '#B98A2C' : '#9AA39C';
        const label = [e.label, e.probability !== null && e.probability !== undefined ? `${e.probability}%` : ''].filter(Boolean).join(' · ');
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          sourceHandle: sides.s,
          targetHandle: sides.t,
          type: 'smoothstep',
          pathOptions: { borderRadius: 10, offset: isBack ? 36 : 20 },
          label: label || undefined,
          labelStyle: { fontSize: 11, fill: '#5E6962', fontWeight: 500 },
          labelBgStyle: { fill: '#FFFFFF', stroke: '#E3E7E2' },
          labelBgPadding: [6, 3] as [number, number],
          labelBgBorderRadius: 4,
          selected,
          markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color },
          style: { stroke: color, strokeWidth: selected || lit || aiChanged ? 2.4 : 1.4, strokeDasharray: aiChanged ? '7 4' : isBack ? '5 4' : undefined },
          ariaLabel: `Connection from ${s.label} to ${t.label}`,
        } as Edge;
      });
  }, [p.edges, p.nodes, horizontal, back, sel.edges, hl.ids, proposal, savedProcess.edges]);

  /* ---------- mutations ---------- */
  const addEdge = useCallback(
    (source: string, target: string) => {
      if (p.edges.some((e) => e.source === source && e.target === target)) return false;
      const src = p.nodes.find((n) => n.id === source);
      const outgoing = p.edges.filter((e) => e.source === source);
      const decisionLabel = src?.type === 'decision' ? nextDecisionOutcome(outgoing) : null;
      if (src?.type === 'decision' && !decisionLabel) {
        toast('A decision has one Yes and one No branch. Remove an existing branch before adding another.', 'warn');
        return false;
      }
      const label = decisionLabel || '';
      const e: ProcessEdge = { id: uid('e'), source, target, label, probability: null, maxIterations: null };
      updateProcess(p.id, (x) => ({ ...x, edges: [...x.edges, e] }));
      track('connection_created');
      return true;
    },
    [p],
  );

  const validConn = useCallback(
    (source: string, target: string) => {
      if (source === target) return false;
      const s = p.nodes.find((n) => n.id === source);
      const t = p.nodes.find((n) => n.id === target);
      if (!s || !t) return false;
      if (s.type === 'end' || t.type === 'start' || s.type === 'annotation' || t.type === 'annotation') return false;
      return !p.edges.some((e) => e.source === source && e.target === target);
    },
    [p],
  );
  const isValidConnection: IsValidConnection = useCallback((c) => validConn(c.source!, c.target!), [validConn]);

  const centerPos = () => {
    const el = wrapRef.current?.getBoundingClientRect();
    if (!el) return { x: 0, y: 0 };
    return rf.screenToFlowPosition({ x: el.left + el.width / 2, y: el.top + el.height / 2 });
  };

  const addNode = useCallback(
    (type: NodeType, at?: { x: number; y: number }) => {
      const z = NODE_SIZE[type];
      const anchor = sel.nodes.length === 1 ? p.nodes.find((n) => n.id === sel.nodes[0]) : undefined;
      const canChain = anchor && !['end', 'annotation'].includes(anchor.type) && !['start', 'annotation'].includes(type);
      let pos: { x: number; y: number };
      if (at) pos = { x: at.x - z.w / 2, y: at.y - z.h / 2 };
      else if (canChain) {
        const az = NODE_SIZE[anchor!.type];
        pos = horizontal
          ? { x: anchor!.position.x + az.w + 64, y: anchor!.position.y + az.h / 2 - z.h / 2 }
          : { x: anchor!.position.x + az.w / 2 - z.w / 2, y: anchor!.position.y + az.h + 56 };
      } else {
        const c = centerPos();
        pos = { x: c.x - z.w / 2, y: c.y - z.h / 2 };
      }
      pos = { x: snap(pos.x), y: snap(pos.y) };
      for (let k = 0; k < 20 && p.nodes.some((n) => Math.abs(n.position.x - pos.x) < z.w * 0.8 && Math.abs(n.position.y - pos.y) < z.h); k++) {
        pos = horizontal ? { x: pos.x, y: pos.y + z.h + 32 } : { x: pos.x + z.w + 32, y: pos.y };
      }
      const id = uid('n');
      const lane = laneAt(p, pos.x, pos.y, z.h, z.w);
      const dept = ['start', 'end', 'annotation'].includes(type) ? null : lane ?? (canChain ? anchor!.departmentId ?? null : null);
      const noLabour = ['waiting', 'external', 'decision', 'start', 'end', 'annotation'].includes(type);
      const node: ProcessNode = makeNode(id, type, DEFAULT_LABEL[type], dept, { e: noLabour ? null : 1 }, pos);
      const newEdge: ProcessEdge[] = canChain ? [{ id: uid('e'), source: anchor!.id, target: id, label: '', probability: null, maxIterations: null }] : [];
      updateProcess(p.id, (x) => ({ ...x, nodes: [...x.nodes, node], edges: [...x.edges, ...newEdge] }));
      setSel({ nodes: [id], edges: [] });
      setPanel((s) => ({ open: narrow ? s.open : true, tab: 'properties' }));
      setAddOpen(false);
      // keep the new step in view
      setTimeout(() => {
        const el = wrapRef.current?.getBoundingClientRect();
        if (!el) return;
        const tl = rf.flowToScreenPosition({ x: pos.x, y: pos.y });
        const br = rf.flowToScreenPosition({ x: pos.x + z.w, y: pos.y + z.h });
        if (tl.x < el.left + 60 || br.x > el.right - 20 || tl.y < el.top + 60 || br.y > el.bottom - 60)
          rf.setCenter(pos.x + z.w / 2, pos.y + z.h / 2, { zoom: rf.getZoom(), duration: reduced() ? 0 : 250 });
      }, 60);
      track('node_added', { node_type: type });
      if (newEdge.length) track('connection_created');
    },
    [p, sel.nodes, horizontal, narrow, rf],
  );

  const addStartEnd = () => addNode(p.nodes.some((n) => n.type === 'start') ? 'end' : 'start');

  const deleteSelection = useCallback(() => {
    if (!sel.nodes.length && !sel.edges.length) {
      toast('Select a step or connection to delete', 'warn');
      return;
    }
    const ns = new Set(sel.nodes);
    const es = new Set(sel.edges);
    updateProcess(p.id, (x) => ({ ...x, nodes: x.nodes.filter((n) => !ns.has(n.id)), edges: x.edges.filter((e) => !es.has(e.id) && !ns.has(e.source) && !ns.has(e.target)) }));
    setSel({ nodes: [], edges: [] });
  }, [p.id, sel]);

  const duplicateSelection = useCallback(() => {
    if (!sel.nodes.length) return;
    const map = new Map<string, string>();
    const copies = p.nodes
      .filter((n) => sel.nodes.includes(n.id))
      .map((n) => {
        const id = uid('n');
        map.set(n.id, id);
        return { ...JSON.parse(JSON.stringify(n)), id, position: { x: n.position.x + 32, y: n.position.y + 32 }, label: n.label } as ProcessNode;
      });
    const es = p.edges.filter((e) => map.has(e.source) && map.has(e.target)).map((e) => ({ ...e, id: uid('e'), source: map.get(e.source)!, target: map.get(e.target)! }));
    updateProcess(p.id, (x) => ({ ...x, nodes: [...x.nodes, ...copies], edges: [...x.edges, ...es] }));
    setSel({ nodes: copies.map((c) => c.id), edges: [] });
  }, [p, sel.nodes]);

  const fit = useCallback(() => rf.fitView({ padding: 0.15, duration: reduced() ? 0 : 250 }), [rf]);
  const layout = () => {
    updateProcess(p.id, (x) => autoLayout(x));
    setTimeout(fit, 60);
  };

  const focusNodes = (ids: string[], key: string) => {
    if (hl.key === key) {
      setHl({ ids: new Set(), key: null });
      return;
    }
    setHl({ ids: new Set(ids), key });
    if (ids.length && mode === 'diagram') setTimeout(() => rf.fitView({ nodes: ids.map((id) => ({ id })), padding: 0.5, maxZoom: 1.1, duration: reduced() ? 0 : 300 }), 30);
  };

  useEffect(() => {
    const f = takeFocus();
    if (f) {
      setPanel({ open: !narrow, tab: 'analysis' });
      setTimeout(() => focusNodes(f.ids, f.key), 250);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- React Flow handlers ---------- */
  const onNodesChange = useCallback((changes: NodeChange[]) => {
    const rest = changes.filter((c) => c.type !== 'select' && c.type !== 'remove');
    if (rest.length) setNodes((nds) => applyNodeChanges(rest, nds));
    const selCh = changes.filter((c) => c.type === 'select') as { id: string; selected: boolean }[];
    if (selCh.length)
      setSel((s) => {
        const set = new Set(s.nodes);
        for (const c of selCh) {
          if (c.id.startsWith('lane-')) continue;
          if (c.selected) set.add(c.id);
          else set.delete(c.id);
        }
        const nodesSel = [...set];
        if (nodesSel.length === s.nodes.length && nodesSel.every((x) => s.nodes.includes(x))) return s;
        return { ...s, nodes: nodesSel };
      });
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    const selCh = changes.filter((c) => c.type === 'select') as { id: string; selected: boolean }[];
    if (selCh.length)
      setSel((s) => {
        const set = new Set(s.edges);
        for (const c of selCh) c.selected ? set.add(c.id) : set.delete(c.id);
        const es = [...set];
        if (es.length === s.edges.length && es.every((x) => s.edges.includes(x))) return s;
        return { ...s, edges: es };
      });
  }, []);

  const commitPositions = (moved: Node[]) => {
    const pos = new Map(moved.filter((n) => !n.id.startsWith('lane-')).map((n) => [n.id, n.position]));
    if (!pos.size) return;
    updateProcess(
      p.id,
      (x) => ({
        ...x,
        nodes: x.nodes.map((n) => {
          const np = pos.get(n.id);
          if (!np) return n;
          const z = NODE_SIZE[n.type];
          const lane = ['start', 'end', 'annotation'].includes(n.type) ? null : laneAt(x, np.x, np.y, z.h, z.w);
          return { ...n, position: { x: np.x, y: np.y }, departmentId: lane ?? n.departmentId };
        }),
      }),
      { history: false },
    );
  };

  const onConnect = useCallback((c: Connection) => {
    const sourceNode = p.nodes.find((n) => n.id === c.source);
    const decisionFull = sourceNode?.type === 'decision' && !nextDecisionOutcome(p.edges.filter((e) => e.source === c.source));
    if (decisionFull) toast('This decision already has Yes and No branches.', 'warn');
    else if (validConn(c.source, c.target)) addEdge(c.source, c.target);
  }, [validConn, addEdge, p.nodes, p.edges]);

  const onNodeClick = (_: React.MouseEvent, node: Node) => {
    if (node.id.startsWith('lane-')) return;
    if (tool === 'connect') {
      if (!connectFrom) {
        setConnectFrom(node.id);
        return;
      }
      if (validConn(connectFrom, node.id)) addEdge(connectFrom, node.id);
      else toast('These two steps cannot be connected in that direction', 'warn');
      setConnectFrom(null);
      return;
    }
    if (narrow) setPanel({ open: true, tab: 'properties' });
    else if (!panel.open) setPanel({ open: true, tab: 'properties' });
    else if (panel.tab !== 'properties') setPanel({ open: true, tab: 'properties' });
  };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (proposal) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (document.querySelector('.modal')) return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') {
        e.preventDefault();
        e.shiftKey ? redo(p.id) : undo(p.id);
      } else if (mod && k === 'y') {
        e.preventDefault();
        redo(p.id);
      } else if (mod && k === 'd') {
        e.preventDefault();
        duplicateSelection();
      } else if (mod && k === 'a') {
        e.preventDefault();
        setSel({ nodes: p.nodes.map((n) => n.id), edges: [] });
      } else if (!mod && !e.altKey) {
        if (k === 'v') setTool('select');
        else if (k === 'h') setTool('pan');
        else if (k === 'c') setTool('connect');
        else if (k === 'a') addNode('activity');
        else if (k === 'q') addNode('decision');
        else if (k === 'n') addNode('annotation');
        else if (k === 'f') fit();
        else if (k === 'l') layout();
        else if (k === '?') setKeysOpen((x) => !x);
        else if (k === 'escape') {
          setConnectFrom(null);
          setHl({ ids: new Set(), key: null });
          setSel({ nodes: [], edges: [] });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  /* ---------- panel content ---------- */
  const selNode = sel.nodes.length === 1 && sel.edges.length === 0 ? p.nodes.find((n) => n.id === sel.nodes[0]) : undefined;
  const selEdge = sel.edges.length === 1 && sel.nodes.length === 0 ? p.edges.find((e) => e.id === sel.edges[0]) : undefined;
  let props: React.ReactNode;
  if (selNode) props = <NodeProperties key={selNode.id} p={p} node={selNode} a={a} onDelete={deleteSelection} onDuplicate={duplicateSelection} />;
  else if (selEdge) props = <EdgeProperties key={selEdge.id} p={p} edge={selEdge} a={a} onDelete={deleteSelection} />;
  else if (sel.nodes.length > 1) props = <MultiProperties p={p} ids={sel.nodes} onDelete={deleteSelection} onDuplicate={duplicateSelection} />;
  else props = <ProcessProperties p={p} />;

  const addDecisionWithQuestion = (question: string) => {
    const label = question.trim() || 'Has the request been approved?';
    const z = NODE_SIZE.decision;
    const anchor = sel.nodes.length === 1 ? p.nodes.find((n) => n.id === sel.nodes[0]) : undefined;
    const canChain = anchor && !['end', 'annotation'].includes(anchor.type);
    const pos = canChain
      ? horizontal
        ? { x: snap(anchor!.position.x + NODE_SIZE[anchor!.type].w + 64), y: snap(anchor!.position.y) }
        : { x: snap(anchor!.position.x), y: snap(anchor!.position.y + NODE_SIZE[anchor!.type].h + 56) }
      : (() => { const c = centerPos(); return { x: snap(c.x - z.w / 2), y: snap(c.y - z.h / 2) }; })();
    const id = uid('n');
    const node: ProcessNode = makeNode(id, 'decision', label, anchor?.departmentId ?? null, { e: null }, pos);
    const newEdges: ProcessEdge[] = canChain ? [{ id: uid('e'), source: anchor!.id, target: id, label: '', probability: null, maxIterations: null }] : [];
    updateProcess(p.id, (x) => ({ ...x, nodes: [...x.nodes, node], edges: [...x.edges, ...newEdges] }));
    setSel({ nodes: [id], edges: [] });
    setPanel({ open: true, tab: 'properties' });
    setDecisionPrompt(false);
    setDecisionQ('');
    toast('Decision added. Connect two destination steps; the branches will be labelled Yes and No.');
    track('node_added', { node_type: 'decision' });
  };

  const tools: { id: string; label: string; short?: string; key: string; icon: JSX.Element; on?: boolean; act: () => void; tour?: string; mobile?: boolean }[] = [
    { id: 'select', label: 'Select', short: 'Select', key: 'V', icon: <I.select />, on: tool === 'select', act: () => setTool('select'), mobile: true },
    { id: 'add', label: 'Add step', short: 'Step', key: 'A', icon: <I.step />, on: addOpen, act: () => setAddOpen((x) => !x), tour: 'add-step', mobile: true },
    { id: 'decision', label: 'Add decision', short: 'Decision', key: 'Q', icon: <I.decision />, act: () => setDecisionPrompt(true), mobile: true },
    { id: 'startend', label: p.nodes.some((n) => n.type === 'start') ? 'Add end' : 'Add start', short: 'Start', key: '', icon: <I.startEnd />, act: addStartEnd },
    { id: 'connect', label: 'Connect steps', short: 'Connect', key: 'C', icon: <I.connect />, on: tool === 'connect', act: () => setTool(tool === 'connect' ? 'select' : 'connect'), mobile: true },
    { id: 'note', label: 'Add note', short: 'Note', key: 'N', icon: <I.note />, act: () => addNode('annotation'), mobile: true },
    {
      id: 'lanes',
      label: lanesOn ? 'Hide swimlanes' : 'Departments and swimlanes',
      key: '',
      icon: <I.lanes />,
      on: lanesOn,
      act: () => {
        if (!p.departments.length) {
          setSel({ nodes: [], edges: [] });
          setPanel({ open: true, tab: 'properties' });
          toast('Add departments in the panel to use swimlanes');
          return;
        }
        updateProcess(p.id, (x) => autoLayout({ ...x, settings: { ...x.settings, swimlanes: !x.settings.swimlanes } }));
        setTimeout(fit, 60);
      },
    },
    { id: 'pan', label: 'Pan (or hold Space)', key: 'H', icon: <I.pan />, on: tool === 'pan', act: () => setTool(tool === 'pan' ? 'select' : 'pan'), mobile: true },
    { id: 'delete', label: 'Delete selection', short: 'Delete', key: 'Del', icon: <I.trash />, act: deleteSelection, mobile: true },
  ];

  const panelEl = (
    <aside className={`rpanel${panel.open ? ' open' : ''}${proposal ? ' ai-review-panel' : ''}`} aria-label="Properties, analysis and AI editing" data-tour="panel">
      <div className="rpanel-tabs" role="tablist">
        <button role="tab" aria-selected={panel.tab === 'properties'} className={panel.tab === 'properties' ? 'on' : ''} disabled={!!proposal} onClick={() => setPanel({ open: true, tab: 'properties' })}>
          Properties
        </button>
        <button
          role="tab"
          data-tour="analysis-tab"
          aria-selected={panel.tab === 'analysis'}
          className={panel.tab === 'analysis' ? 'on' : ''}
          disabled={!!proposal}
          onClick={() => {
            setPanel({ open: true, tab: 'analysis' });
            track('analysis_opened', { view: 'panel' });
          }}
        >
          Analysis
          {a.findings.length > 0 && <span className="count">{a.findings.length}</span>}
        </button>
        <button role="tab" aria-selected={panel.tab === 'assistant'} className={`ai-tab${panel.tab === 'assistant' ? ' on' : ''}`} onClick={() => setPanel({ open: true, tab: 'assistant' })}>
          <svg className="ai-edit-button-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8L10 2.5Z" fill="currentColor"/><path d="m15.7 2 .6 1.7L18 4.3l-.6 1.6-.6-1.6-1.7-.6 1.7-.6.6-1.7Z" fill="currentColor"/></svg> Describe edit
        </button>
        <button className="icon-btn sm" aria-label="Close panel" onClick={() => setPanel((s) => ({ ...s, open: false }))}>
          <I.close size={16} />
        </button>
      </div>
      <div className="rpanel-body">{panel.tab === 'properties' ? props : panel.tab === 'analysis' ? <AnalysisPanel p={p} a={a} onFocus={focusNodes} focused={hl.key} /> : <AiEditPanel process={savedProcess} proposal={proposal} initialSummary={proposalSummary} onPropose={(next, summary) => { setProposal(next); setProposalSummary(summary || 'Review the AI-suggested map change.'); }} onAccept={() => { if (proposal) { updateProcess(savedProcess.id, () => proposal); setProposal(null); setProposalSummary(''); setPanel({ open: true, tab: 'assistant' }); toast('AI-suggested change accepted. You can undo it from the toolbar.'); } }} onDiscard={() => { setProposal(null); setProposalSummary(''); setPanel({ open: true, tab: 'assistant' }); toast('Draft discarded. Your saved map is unchanged.'); }} />}</div>
    </aside>
  );

  return (
    <div className={`editor tool-${tool}${narrow ? ' narrow' : ''}`}>
      {proposal && <div className="ai-draft-banner" role="status"><span><strong>Draft preview</strong> · Not saved yet.</span><button className="link-btn sm" onClick={() => setProposal(null)}>Discard draft</button></div>}
      <div className="toolbar" role="toolbar" aria-label="Canvas tools" aria-orientation={narrow ? 'horizontal' : 'vertical'}>
        {tools
          .filter((t) => !narrow || t.mobile)
          .map((t) => (
            <div key={t.id} className="tool-wrap">
              <button
                className={`tool${t.on ? ' on' : ''}`}
                aria-label={t.label}
                aria-pressed={t.on}
                data-tip={t.id === 'add' && addOpen ? undefined : `${t.label}${t.key ? ` (${t.key})` : ''}`}
                data-tour={t.tour}
                onClick={t.act}
                disabled={!!proposal || (mode === 'list' && ['select', 'connect', 'pan', 'lanes'].includes(t.id))}
              >
                {t.icon}
                {t.short && <span className="tool-lbl">{t.short}</span>}
              </button>
              {t.id === 'add' && addOpen && (
                <div className="add-menu" role="menu">
                  {ADD_TYPES.map((ty) => (
                    <button key={ty} role="menuitem" onClick={() => addNode(ty)}>
                      <span className={`type-dot t-${ty}`} /> {NODE_TYPE_LABEL[ty]}
                    </button>
                  ))}
                  {narrow && (
                    <>
                      <button role="menuitem" onClick={() => addNode('decision')}>
                        <span className="type-dot t-decision" /> Decision
                      </button>
                      <button role="menuitem" onClick={addStartEnd}>
                        <span className="type-dot t-start" /> Start or end
                      </button>
                    </>
                  )}
                  <p className="fine">{sel.nodes.length === 1 ? 'Placed after the selected step and connected.' : 'Placed in the centre of the canvas.'}</p>
                </div>
              )}
            </div>
          ))}
        <div className="tool-spacer" />
        {!narrow && (
          <button className="tool" aria-label="Keyboard shortcuts" data-tip="Keyboard shortcuts (?)" onClick={() => setKeysOpen((x) => !x)}>
            <I.help />
          </button>
        )}
      </div>

      <div className="canvas-wrap" ref={wrapRef} data-tour="canvas">
        <div className="canvas-top">
          <div className="seg" role="group" aria-label="Representation">
            <button className={mode === 'diagram' ? 'on' : ''} aria-pressed={mode === 'diagram'} onClick={() => setMode('diagram')}>
              <I.diagram size={15} /> Diagram
            </button>
            <button className={mode === 'list' ? 'on' : ''} aria-pressed={mode === 'list'} onClick={() => setMode('list')}>
              <I.list size={15} /> List
            </button>
          </div>
          {(() => {
            const issueCount = a.issues.filter((i) => i.level === 'error' || i.level === 'warning').length;
            const status = a.r.status === 'none' ? 'incomplete' : issueCount > 0 ? 'attention' : 'ready';
            const label = status === 'ready' ? 'Ready to analyse' : status === 'attention' ? `Needs attention (${issueCount})` : 'Incomplete process';
            return (
              <button
                className={`status s-${status === 'ready' ? 'complete' : status === 'attention' ? 'partial' : 'none'}`}
                style={{ border: '1px solid var(--line)', cursor: 'pointer', marginLeft: 8 }}
                onClick={() => setPanel({ open: true, tab: 'analysis' })}
                title="View process readiness and findings"
              >
                {label}
              </button>
            );
          })()}
          <button className="btn primary sm ai-open-button ai-open-mobile" onClick={() => setPanel({ open: true, tab: 'assistant' })}><svg className="ai-edit-button-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8L10 2.5Z" fill="currentColor" /><path d="m15.7 2 .6 1.7L18 4.3l-1.7.6-.6 1.6-.6-1.6-1.7-.6 1.7-.6.6-1.7Z" fill="currentColor" /></svg> Describe an edit</button>
          {!panel.open && (
            <button className="btn ghost sm panel-open" onClick={() => setPanel({ open: true, tab: 'analysis' })}>
              <I.panel size={15} /> Analysis{a.findings.length ? ` · ${a.findings.length}` : ''}
            </button>
          )}
        </div>
        <button className="btn primary ai-open-button ai-open-desktop" onClick={() => setPanel({ open: true, tab: 'assistant' })}><svg className="ai-edit-button-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M10 2.5 11.8 8.2 17.5 10l-5.7 1.8L10 17.5l-1.8-5.7L2.5 10l5.7-1.8L10 2.5Z" fill="currentColor" /><path d="m15.7 2 .6 1.7L18 4.3l-1.7.6-.6 1.6-.6-1.6-1.7-.6 1.7-.6.6-1.7Z" fill="currentColor" /></svg> Describe an edit</button>
        {tool === 'connect' && (
          <div className="mode-hint" role="status">
            <span className="mode-hint-text">{connectFrom ? `From “${p.nodes.find((n) => n.id === connectFrom)?.label}”: now click the step it leads to.` : 'Click the first step, then the step it leads to.'}</span>
            <button className="link-btn sm" onClick={() => { setTool('select'); setConnectFrom(null); }}>
              Done
            </button>
          </div>
        )}
        {hl.ids.size > 0 && mode === 'diagram' && (
          <div className="mode-hint amber" role="status">
            Highlighting {hl.ids.size} step{hl.ids.size > 1 ? 's' : ''} from the analysis
            <button className="link-btn sm" onClick={() => setHl({ ids: new Set(), key: null })}>
              Clear
            </button>
          </div>
        )}
        {mode === 'list' ? (
          <ListView
            p={p}
            a={a}
            selected={sel.nodes}
            onSelect={(id) => {
              setSel({ nodes: [id], edges: [] });
              setPanel({ open: true, tab: 'properties' });
            }}
          />
        ) : (
          <div
            className="flow"
            onDoubleClick={(e) => {
              if (proposal) return;
              if ((e.target as HTMLElement).classList.contains('react-flow__pane')) addNode('activity', rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
            }}
          >
            {p.nodes.length === 0 && (
              <div className="canvas-empty">
                <h3>Start with a blank canvas</h3>
                <p>Add a start point, then the first step. Double-click anywhere to add an activity.</p>
                <div className="row gap8">
                  <button className="btn primary sm" disabled={!!proposal} onClick={() => addNode('start')}>
                    Add start point
                  </button>
                  <button className="btn ghost sm" onClick={() => addNode('activity')}>
                    Add activity
                  </button>
                </div>
              </div>
            )}
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onNodeDragStart={() => checkpoint(p.id)}
              onNodeDragStop={(_, __, moved) => commitPositions(moved)}
              onSelectionDragStart={() => checkpoint(p.id)}
              onSelectionDragStop={(_, moved) => commitPositions(moved)}
              onDelete={({ nodes: dn, edges: de }) => {
                const ns = new Set(dn.map((n) => n.id).filter((id) => !id.startsWith('lane-')));
                const es = new Set(de.map((e) => e.id));
                if (!ns.size && !es.size) return;
                updateProcess(p.id, (x) => ({ ...x, nodes: x.nodes.filter((n) => !ns.has(n.id)), edges: x.edges.filter((e) => !es.has(e.id) && !ns.has(e.source) && !ns.has(e.target)) }));
              }}
              onNodeClick={onNodeClick}
              onPaneClick={() => {
                setAddOpen(false);
                setConnectFrom(null);
                setSel({ nodes: [], edges: [] });
              }}
              connectionMode={ConnectionMode.Loose}
              snapToGrid
              snapGrid={[16, 16]}
              deleteKeyCode={['Delete', 'Backspace']}
              multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
              selectionOnDrag={tool === 'select' && !narrow}
              panOnDrag={tool === 'pan' || narrow ? true : [1, 2]}
              nodesDraggable={!proposal}
              nodesConnectable={!proposal}
              elementsSelectable={!proposal}
              edgesReconnectable={!proposal}
              selectionMode={SelectionMode.Partial}
              zoomOnDoubleClick={false}
              minZoom={0.2}
              maxZoom={2}
              onInit={(inst) => {
                const el = wrapRef.current?.getBoundingClientRect();
                if (!el || !p.nodes.length) return;
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                for (const n of p.nodes) {
                  const z = NODE_SIZE[n.type];
                  minX = Math.min(minX, n.position.x);
                  minY = Math.min(minY, n.position.y);
                  maxX = Math.max(maxX, n.position.x + z.w);
                  maxY = Math.max(maxY, n.position.y + z.h);
                }
                if (lanesOn) {
                  if (horizontal) { minX = Math.min(0, minX - LANE_HEADER - 40); minY = Math.min(minY, 0); maxY = Math.max(maxY, p.departments.length * LANE); }
                  else { minY = Math.min(0, minY - 56); minX = Math.min(minX, 0); maxX = Math.max(maxX, p.departments.length * 260); }
                }
                const W = el.width, H = el.height - 50;
                const fitZoom = Math.min(W / (maxX - minX + 80), H / (maxY - minY + 80));
                const floor = narrow ? 0.5 : 0.62;
                if (fitZoom >= floor) { inst.fitView({ padding: 0.12, maxZoom: 1 }); return; }
                const zoom = floor;
                const gh = (maxY - minY) * zoom;
                inst.setViewport({ x: 24 - minX * zoom, y: gh < H ? 50 + (H - gh) / 2 - minY * zoom : 64 - minY * zoom, zoom });
              }}
              connectionRadius={28}
              elevateEdgesOnSelect
            >
              <Background variant={BackgroundVariant.Dots} gap={16} size={1.1} color="#CDD3CC" />
            </ReactFlow>
            <ZoomBar onFit={fit} onLayout={layout} />
          </div>
        )}
        {tour && !narrow && <Onboarding onClose={() => setTour(false)} />}
        {keysOpen && (
          <div className="keys" role="dialog" aria-label="Keyboard shortcuts">
            <div className="row spread">
              <strong>Keyboard shortcuts</strong>
              <button className="icon-btn sm" aria-label="Close" onClick={() => setKeysOpen(false)}>
                <I.close size={15} />
              </button>
            </div>
            <dl>
              {[
                ['A', 'Add activity'],
                ['Q', 'Add decision'],
                ['N', 'Add note'],
                ['C', 'Connector tool'],
                ['V / H', 'Select / pan'],
                ['Space + drag', 'Pan'],
                ['Shift + click', 'Multi-select'],
                ['Ctrl/⌘ + D', 'Duplicate'],
                ['Delete', 'Delete selection'],
                ['Ctrl/⌘ + Z', 'Undo'],
                ['Ctrl/⌘ + Shift + Z', 'Redo'],
                ['F', 'Fit to view'],
                ['L', 'Automatic layout'],
                ['Esc', 'Clear selection'],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>
                    <kbd>{k}</kbd>
                  </dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <button
              className="link-btn sm"
              onClick={() => {
                setKeysOpen(false);
                setTour(true);
              }}
            >
              Replay the introduction
            </button>
          </div>
        )}
      </div>
      {panelEl}
      {narrow && panel.open && <div className="sheet-scrim" onClick={() => setPanel((s) => ({ ...s, open: false }))} />}
      {decisionPrompt && (
        <Modal
          title="Add a decision"
          onClose={() => { setDecisionPrompt(false); setDecisionQ(''); }}
          footer={
            <>
              <button className="btn ghost" onClick={() => { setDecisionPrompt(false); setDecisionQ(''); }}>Cancel</button>
              <button className="btn primary" onClick={() => addDecisionWithQuestion(decisionQ)}>Add decision</button>
            </>
          }
        >
          <p className="muted" style={{ marginBottom: 12 }}>Enter the question this decision checks. After adding it, connect both <strong>Yes</strong> and <strong>No</strong> branches to their next steps.</p>
          <label className="field">
            <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--ink2)' }}>Decision question</span>
            <input
              autoFocus
              value={decisionQ}
              placeholder="Has the request been approved?"
              onChange={(e) => setDecisionQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addDecisionWithQuestion(decisionQ)}
            />
          </label>
        </Modal>
      )}
    </div>
  );
}

function ZoomBar({ onFit, onLayout }: { onFit: () => void; onLayout: () => void }) {
  const rf = useReactFlow();
  const { zoom } = useViewport();
  const d = reduced() ? 0 : 150;
  return (
    <div className="zoombar" role="group" aria-label="Zoom">
      <button className="icon-btn sm" aria-label="Zoom out" onClick={() => rf.zoomOut({ duration: d })}>
        <I.minus size={15} />
      </button>
      <span className="num zoom-val">{Math.round(zoom * 100)}%</span>
      <button className="icon-btn sm" aria-label="Zoom in" onClick={() => rf.zoomIn({ duration: d })}>
        <I.plus size={15} />
      </button>
      <span className="zsep" />
      <button className="icon-btn sm" aria-label="Fit to view" data-tip="Fit to view (F)" onClick={onFit}>
        <I.fit size={15} />
      </button>
      <button className="icon-btn sm" aria-label="Automatic layout" data-tip="Automatic layout (L)" onClick={onLayout}>
        <I.layout size={15} />
      </button>
    </div>
  );
}

export function EditorView({ process }: { process: Process }) {
  const [initialProposal] = useState(() => takeProcessProposal(process.id));
  return (
    <ReactFlowProvider>
      <ProcessShell process={process} view="map">
        <Editor p={process} initialProposal={initialProposal} />
      </ProcessShell>
    </ReactFlowProvider>
  );
}
