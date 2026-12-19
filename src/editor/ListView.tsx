import type { Duration, Process } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import type { Analysis } from '../useAnalysis';
import { updNode } from './Properties';

function DurCell({ label, d, onChange }: { label: string; d: Duration; onChange: (d: Duration) => void }) {
  return (
    <span className="dcell">
      <input
        aria-label={label}
        inputMode="decimal"
        value={d.value ?? ''}
        placeholder="—"
        onChange={(e) => {
          const t = e.target.value.trim();
          const v = t === '' ? null : Number(t);
          if (v === null || (!Number.isNaN(v) && v >= 0)) onChange({ ...d, value: v });
        }}
      />
      <span className="unit">{d.unit === 'min' ? 'min' : d.unit === 'h' ? 'h' : 'd'}</span>
    </span>
  );
}

/** Text-based, keyboard-friendly representation of the process: an alternative to the diagram. */
export function ListView({ p, a, onSelect, selected }: { p: Process; a: Analysis; onSelect: (id: string) => void; selected: string[] }) {
  const order = orderNodes(p, a);
  const dn = new Map(p.departments.map((d) => [d.id, d.name]));
  return (
    <div className="listview">
      <table className="table stack">
        <caption className="sr-only">Process steps in order</caption>
        <thead>
          <tr>
            <th>#</th>
            <th>Step</th>
            <th>Type</th>
            <th>Department</th>
            <th className="r">Active</th>
            <th className="r">Waiting</th>
            <th className="r">People</th>
            <th>Leads to</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {order.map((n, i) => {
            const work = !['start', 'end', 'annotation', 'decision'].includes(n.type);
            const outs = p.edges.filter((e) => e.source === n.id);
            const miss = a.missingByNode.get(n.id);
            return (
              <tr key={n.id} className={selected.includes(n.id) ? 'sel' : ''}>
                <td className="num muted">{i + 1}</td>
                <td>
                  <input className="cell-input" aria-label={`Name of step ${i + 1}`} value={n.label} onChange={(e) => updNode(p, n.id, { label: e.target.value }, 'label')} />
                </td>
                <td>{NODE_TYPE_LABEL[n.type]}</td>
                <td>
                  {work || n.type === 'decision' ? (
                    <select aria-label={`Department of ${n.label}`} value={n.departmentId || ''} onChange={(e) => updNode(p, n.id, { departmentId: e.target.value || null })}>
                      <option value="">—</option>
                      {p.departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="muted">{n.departmentId ? dn.get(n.departmentId) : '—'}</span>
                  )}
                </td>
                <td className="r">{work ? <DurCell label={`Active time of ${n.label}`} d={n.active} onChange={(d) => updNode(p, n.id, { active: d }, 'active')} /> : '—'}</td>
                <td className="r">{work ? <DurCell label={`Waiting time of ${n.label}`} d={n.waiting} onChange={(d) => updNode(p, n.id, { waiting: d }, 'waiting')} /> : '—'}</td>
                <td className="r num">{work ? n.employees ?? '—' : '—'}</td>
                <td className="small">
                  {outs.map((e) => `${p.nodes.find((x) => x.id === e.target)?.label}${e.label ? ` (${e.label}${e.probability !== null && e.probability !== undefined ? ` ${e.probability}%` : ''})` : ''}`).join('; ') || '—'}
                </td>
                <td>
                  {miss ? <span className="tag amber">Missing inputs</span> : null}
                  <button className="link-btn sm" onClick={() => onSelect(n.id)}>
                    Details
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Steps in flow order (breadth-first from the start), then anything unconnected. */
export function orderNodes(p: Process, a: Analysis) {
  const seen = new Set<string>();
  const out: Process['nodes'] = [];
  const q = a.r.graph.starts.map((s) => s.id);
  while (q.length) {
    const id = q.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const n = p.nodes.find((x) => x.id === id);
    if (n) out.push(n);
    for (const e of a.r.graph.forwardOut.get(id) || []) q.push(e.target);
  }
  for (const n of p.nodes) if (!seen.has(n.id)) out.push(n);
  // ends last
  return [...out.filter((n) => n.type !== 'end'), ...out.filter((n) => n.type === 'end')];
}
