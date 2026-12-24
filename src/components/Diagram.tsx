import { useMemo } from 'react';
import { NODE_SIZE, LANE, LANE_HEADER, compactLayout } from '../engine/layout';
import { analyseGraph } from '../engine/graph';
import type { NodeType, Process, ProcessNode } from '../engine/types';
import { fmtDurationShort, toMinutes } from '../engine/units';

export type Side = 'l' | 'r' | 't' | 'b';

/** Choose connection sides from relative positions so connectors read clearly. */
export function edgeSides(a: ProcessNode, b: ProcessNode, horizontal: boolean, back = false): { s: Side; t: Side; back: boolean } {
  const sa = NODE_SIZE[a.type];
  const sb = NODE_SIZE[b.type];
  const ax = a.position.x + sa.w / 2;
  const ay = a.position.y + sa.h / 2;
  const bx = b.position.x + sb.w / 2;
  const by = b.position.y + sb.h / 2;
  const dx = bx - ax;
  const dy = by - ay;
  if (horizontal) {
    if (back) {
      if (by < ay - (sa.h + sb.h) / 2) return { s: 't', t: 'b', back };
      if (by > ay + (sa.h + sb.h) / 2) return { s: 'b', t: 't', back };
      return { s: 'b', t: 'b', back };
    }
    if (dx > Math.max(40, (sa.w + sb.w) / 4)) return Math.abs(dy) > 140 && Math.abs(dx) < 300 ? { s: dy > 0 ? 'b' : 't', t: 'l', back } : { s: 'r', t: 'l', back };
    if (dy > 0) return { s: 'b', t: 't', back };
    if (dy < 0) return { s: 't', t: 'b', back };
    return dx < 0 ? { s: 'l', t: 'r', back } : { s: 'r', t: 'l', back };
  }
  if (back) {
    if (bx < ax - (sa.w + sb.w) / 2) return { s: 'l', t: 'r', back };
    if (bx > ax + (sa.w + sb.w) / 2) return { s: 'r', t: 'l', back };
    return { s: 'r', t: 'r', back };
  }
  if (dy > Math.max(40, (sa.h + sb.h) / 4)) return Math.abs(dx) > 160 && Math.abs(dy) < 220 ? { s: dx > 0 ? 'r' : 'l', t: 't', back } : { s: 'b', t: 't', back };
  if (dx > 0) return { s: 'r', t: 'l', back };
  return { s: 'l', t: 'r', back };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const TYPE_FILL: Record<NodeType, { fill: string; stroke: string; dash?: string }> = {
  start: { fill: '#E7EFE8', stroke: '#9DB8A5' },
  end: { fill: '#EEF0EC', stroke: '#9AA39C' },
  activity: { fill: '#FFFFFF', stroke: '#D5DBD5' },
  approval: { fill: '#FBF5E6', stroke: '#E0CB95' },
  waiting: { fill: '#F6F6F2', stroke: '#C9CCC4', dash: '4 3' },
  document: { fill: '#FFFFFF', stroke: '#D5DBD5' },
  system: { fill: '#EEF3F9', stroke: '#AFC3DA' },
  external: { fill: '#FFFFFF', stroke: '#B9BFB8', dash: '5 3' },
  decision: { fill: '#FFFFFF', stroke: '#B9C4BB' },
  annotation: { fill: '#FBF8EE', stroke: '#FBF8EE' },
};

function wrap(text: string, maxChars: number, maxLines = 2): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars && cur) {
      lines.push(cur);
      cur = w;
    } else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const l = lines.slice(0, maxLines);
    l[maxLines - 1] = l[maxLines - 1].replace(/.{0,2}$/, '') + '…';
    return l;
  }
  return lines;
}

function sidePoint(n: ProcessNode, s: Side) {
  const z = NODE_SIZE[n.type];
  const { x, y } = n.position;
  if (s === 'l') return { x, y: y + z.h / 2 };
  if (s === 'r') return { x: x + z.w, y: y + z.h / 2 };
  if (s === 't') return { x: x + z.w / 2, y };
  return { x: x + z.w / 2, y: y + z.h };
}

export interface DiagramOpts {
  /** Wrap the flow into rows of at most this many columns (lanes off) for compact previews. */
  compact?: number;
  showMeta?: boolean;
  highlight?: Set<string>;
  highlightEdges?: Set<string>;
  selected?: string | null;
  interactive?: boolean;
  padding?: number;
}

/** Self-contained SVG markup for a process (used for previews, reports and exports). */
export function diagramSVG(p0: Process, o: DiagramOpts = {}): { svg: string; w: number; h: number } {
  const p = o.compact ? compactLayout(p0, o.compact) : p0;
  const backIds = new Set(analyseGraph(p).backEdges.map((e) => e.id));
  const pad = o.padding ?? 24;
  const horizontal = p.settings.layout === 'horizontal';
  const nodes = p.nodes;
  if (!nodes.length) return { svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"></svg>`, w: 400, h: 200 };
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const n of nodes) {
    const z = NODE_SIZE[n.type];
    minX = Math.min(minX, n.position.x);
    minY = Math.min(minY, n.position.y);
    maxX = Math.max(maxX, n.position.x + z.w);
    maxY = Math.max(maxY, n.position.y + z.h);
  }
  const lanes = p.settings.swimlanes && p.departments.length > 0;
  const parts: string[] = [];
  if (lanes) {
    if (horizontal) {
      minX = Math.min(minX, 0);
      minY = Math.min(minY, 0);
      maxY = Math.max(maxY, p.departments.length * LANE);
      p.departments.forEach((d, i) => {
        parts.push(
          `<rect x="${minX - pad}" y="${i * LANE}" width="${maxX - minX + pad * 2 + 40}" height="${LANE}" fill="${i % 2 ? '#F4F6F2' : '#F8F9F6'}" stroke="#E3E7E2"/>` +
            `<text x="${minX - pad + 14}" y="${i * LANE + 24}" font-size="12" font-weight="600" fill="#5E6962">${esc(d.name)}</text>`,
        );
      });
      void LANE_HEADER;
    } else {
      minY = Math.min(minY, 0);
      minX = Math.min(minX, 0);
      maxX = Math.max(maxX, p.departments.length * 260);
      p.departments.forEach((d, i) => {
        parts.push(
          `<rect x="${i * 260}" y="${minY - pad}" width="260" height="${maxY - minY + pad * 2 + 40}" fill="${i % 2 ? '#F4F6F2' : '#F8F9F6'}" stroke="#E3E7E2"/>` +
            `<text x="${i * 260 + 14}" y="${minY - pad + 22}" font-size="12" font-weight="600" fill="#5E6962">${esc(d.name)}</text>`,
        );
      });
    }
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lowest = maxY;
  const rightmost = maxX;
  // edges
  for (const e of p.edges) {
    const a = byId.get(e.source);
    const b = byId.get(e.target);
    if (!a || !b) continue;
    const { s, t, back } = edgeSides(a, b, horizontal, backIds.has(e.id));
    const P = sidePoint(a, s);
    const Q = sidePoint(b, t);
    let d: string;
    const same = s === t;
    if (same) {
      if (s === 'b' || s === 't') {
        const yy = s === 'b' ? Math.max(P.y, Q.y) + 34 : Math.min(P.y, Q.y) - 34;
        d = `M${P.x},${P.y} V${yy} H${Q.x} V${Q.y + (s === 'b' ? 6 : -6)}`;
      } else {
        const xx = s === 'r' ? Math.max(P.x, Q.x) + 34 : Math.min(P.x, Q.x) - 34;
        d = `M${P.x},${P.y} H${xx} V${Q.y} H${Q.x + (s === 'r' ? 6 : -6)}`;
      }
    } else if ((s === 'r' && t === 'l') || (s === 'l' && t === 'r')) {
      const mx = (P.x + Q.x) / 2;
      d = `M${P.x},${P.y} H${mx} V${Q.y} H${Q.x + (s === 'r' ? -6 : 6)}`;
    } else if ((s === 'b' && t === 't') || (s === 't' && t === 'b')) {
      const my = back ? Q.y + (s === 't' ? 22 : -22) : (P.y + Q.y) / 2;
      d = `M${P.x},${P.y} V${my} H${Q.x} V${Q.y + (s === 'b' ? -6 : 6)}`;
    } else {
      // vertical out, horizontal in (or the reverse)
      d = s === 'b' || s === 't' ? `M${P.x},${P.y} V${Q.y} H${Q.x - 6}` : `M${P.x},${P.y} H${Q.x} V${Q.y - 6}`;
    }
    const hl = !!o.highlightEdges?.has(e.id) || !!(o.highlight && o.highlight.has(a.id) && o.highlight.has(b.id));
    parts.push(`<path d="${d}" fill="none" stroke="${hl ? '#B98A2C' : '#9AA39C'}" stroke-width="1.4" ${back ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#pm-arrow)"/>`);
    const lbl = [e.label, e.probability !== null && e.probability !== undefined ? `${e.probability}%` : ''].filter(Boolean).join(' · ');
    if (lbl) {
      const lx = same && (s === 'r' || s === 'l') ? (s === 'r' ? Math.max(P.x, Q.x) + 34 : Math.min(P.x, Q.x) - 34) : (P.x + Q.x) / 2;
      const ly = same && (s === 'b' || s === 't') ? (s === 'b' ? Math.max(P.y, Q.y) + 34 : Math.min(P.y, Q.y) - 34) : (P.y + Q.y) / 2;
      const w = lbl.length * 6.2 + 12;
      parts.push(`<rect x="${lx - w / 2}" y="${ly - 9}" width="${w}" height="18" rx="4" fill="#FFFFFF" stroke="#E3E7E2"/><text x="${lx}" y="${ly + 4}" font-size="11" text-anchor="middle" fill="#5E6962">${esc(lbl)}</text>`);
    }
  }
  void lowest;
  void rightmost;
  // nodes
  const hpd = p.settings.workingHoursPerDay;
  const dname = new Map(p.departments.map((d) => [d.id, d.name]));
  for (const n of nodes) {
    const z = NODE_SIZE[n.type];
    const st = TYPE_FILL[n.type];
    const { x, y } = n.position;
    const hl = o.highlight?.has(n.id);
    const sel = o.selected === n.id;
    const stroke = sel ? '#294C3D' : hl ? '#C9973A' : st.stroke;
    const sw = sel || hl ? 2 : 1;
    const g: string[] = [];
    if (n.type === 'decision') {
      const cx = x + z.w / 2;
      const cy = y + z.h / 2;
      g.push(`<path d="M${cx},${y} L${x + z.w},${cy} L${cx},${y + z.h} L${x},${cy} Z" fill="${st.fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      const lines = wrap(n.label, 12, 3);
      lines.forEach((l, i) => g.push(`<text x="${cx}" y="${cy + (i - (lines.length - 1) / 2) * 13 + 4}" font-size="11" text-anchor="middle" fill="#202923" font-weight="500">${esc(l)}</text>`));
    } else if (n.type === 'start' || n.type === 'end') {
      g.push(`<rect x="${x}" y="${y}" width="${z.w}" height="${z.h}" rx="${z.h / 2}" fill="${st.fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
      const lines = wrap(n.label, 20, 2);
      lines.forEach((l, i) => g.push(`<text x="${x + z.w / 2}" y="${y + z.h / 2 + (i - (lines.length - 1) / 2) * 13 + 4}" font-size="11.5" text-anchor="middle" fill="#202923" font-weight="500">${esc(l)}</text>`));
    } else if (n.type === 'annotation') {
      g.push(`<rect x="${x}" y="${y}" width="${z.w}" height="${z.h}" rx="4" fill="${st.fill}"/>`);
      wrap(n.label, 32, 3).forEach((l, i) => g.push(`<text x="${x + 10}" y="${y + 20 + i * 14}" font-size="11" font-style="italic" fill="#5E6962">${esc(l)}</text>`));
    } else {
      g.push(`<rect x="${x}" y="${y}" width="${z.w}" height="${z.h}" rx="6" fill="${st.fill}" stroke="${stroke}" stroke-width="${sw}" ${st.dash ? `stroke-dasharray="${st.dash}"` : ''}/>`);
      if (n.type === 'document') g.push(`<path d="M${x + z.w - 14},${y} v10 h14" fill="none" stroke="${st.stroke}"/>`);
      const lines = wrap(n.label, 26, 2);
      lines.forEach((l, i) => g.push(`<text x="${x + 12}" y="${y + 22 + i * 15}" font-size="12.5" fill="#202923" font-weight="500">${esc(l)}</text>`));
      if (o.showMeta !== false) {
        const a = toMinutes(n.active, hpd);
        const w = toMinutes(n.waiting, hpd);
        const meta = [n.departmentId ? dname.get(n.departmentId) : '', a !== null ? fmtDurationShort(a, hpd) : '', w ? `+${fmtDurationShort(w, hpd)} wait` : ''].filter(Boolean).join(' · ');
        g.push(`<text x="${x + 12}" y="${y + z.h - 12}" font-size="10.5" fill="#77817A">${esc(meta)}</text>`);
      }
    }
    parts.push(`<g ${o.interactive ? `data-id="${esc(n.id)}" class="dg-node" tabindex="0" role="button" aria-label="${esc(n.label)}"` : ''}>${g.join('')}</g>`);
  }
  const vbX = minX - pad;
  const vbY = minY - pad;
  const w = maxX - minX + pad * 2 + 40;
  const h = maxY - minY + pad * 2 + 40;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${w} ${h}" width="${w}" height="${h}" font-family="Montserrat, ui-sans-serif, system-ui, sans-serif"><defs><marker id="pm-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#9AA39C"/></marker></defs><rect x="${vbX}" y="${vbY}" width="${w}" height="${h}" fill="#F8F9F6"/>${parts.join('')}</svg>`;
  return { svg, w, h };
}

export function Diagram({ process, className, opts, onNodeClick, label }: { process: Process; className?: string; opts?: DiagramOpts; onNodeClick?: (id: string) => void; label?: string }) {
  const { svg } = useMemo(() => diagramSVG(process, { ...opts, interactive: !!onNodeClick }), [process, opts, onNodeClick]);
  return (
    <div
      className={`diagram ${className || ''}`}
      role={onNodeClick ? 'group' : 'img'}
      aria-label={label || `Process diagram: ${process.name}`}
      onClick={(e) => {
        const g = (e.target as Element).closest('[data-id]');
        if (g && onNodeClick) onNodeClick(g.getAttribute('data-id')!);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const g = (e.target as Element).closest('[data-id]');
        if (g && onNodeClick) {
          e.preventDefault();
          onNodeClick(g.getAttribute('data-id')!);
        }
      }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
