import { Diagram } from '../components/Diagram';
import { I } from '../components/Icons';
import { ProcessShell } from '../components/ProcessShell';
import { copyText, saveFile } from '../components/ui';
import { track } from '../analytics';
import type { Process } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import { fmtDuration, fmtMoney, fmtNum, plural, toMinutes } from '../engine/units';
import { rateFor } from '../engine/calc';
import { orderNodes } from '../editor/ListView';
import { updateProcess, useStore } from '../store';
import { useAnalysis, type Analysis } from '../useAnalysis';

function Editable({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return <textarea className="doc-edit" aria-label={label} value={value} placeholder={placeholder} rows={Math.max(2, Math.ceil((value.length || 1) / 90))} onChange={(e) => onChange(e.target.value)} />;
}

export function docModel(p: Process, a: Analysis, partner?: Process) {
  const hpd = p.settings.workingHoursPerDay;
  const steps = orderNodes(p, a).filter((n) => !['start', 'end', 'annotation'].includes(n.type));
  const dn = new Map(p.departments.map((d) => [d.id, d.name]));
  const starts = p.nodes.filter((n) => n.type === 'start').map((n) => n.label);
  const ends = p.nodes.filter((n) => n.type === 'end').map((n) => n.label);
  const depts = p.departments
    .map((d) => ({ name: d.name, steps: p.nodes.filter((n) => n.departmentId === d.id && n.type !== 'annotation').length, roles: [...new Set(p.nodes.filter((n) => n.departmentId === d.id && n.role).map((n) => n.role!))] }))
    .filter((d) => d.steps > 0);
  const label = (id: string) => p.nodes.find((n) => n.id === id)?.label ?? '';
  const stepLines = steps.map((n, i) => {
    const outs = p.edges.filter((e) => e.source === n.id);
    return {
      no: i + 1,
      n,
      dept: n.departmentId ? dn.get(n.departmentId) : '',
      time: [toMinutes(n.active, hpd) !== null ? `${fmtDuration(toMinutes(n.active, hpd), hpd)} active` : '', toMinutes(n.waiting, hpd) ? `${fmtDuration(toMinutes(n.waiting, hpd), hpd)} waiting` : ''].filter(Boolean).join(', '),
      branches: n.type === 'decision' ? outs.map((e) => `${e.label || 'Unlabelled'}${e.probability !== null && e.probability !== undefined ? ` (${e.probability}%)` : ''} → ${label(e.target)}`) : [],
    };
  });
  const outputs = p.nodes.filter((n) => n.type === 'document').map((n) => n.label);
  let changes: string[] = [];
  if (partner) {
    const cur = p.variant === 'current' ? p : partner;
    const pro = p.variant === 'current' ? partner : p;
    const cl = new Set(cur.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).map((n) => n.label));
    const pl = new Set(pro.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).map((n) => n.label));
    changes = [...[...pl].filter((x) => !cl.has(x)).map((x) => `New or changed step: ${x}`), ...[...cl].filter((x) => !pl.has(x)).map((x) => `Removed or replaced step: ${x}`)];
  }
  return { steps: stepLines, starts, ends, depts, outputs, changes, hpd, dn };
}

export function toMarkdown(p: Process, a: Analysis, partner?: Process) {
  const m = docModel(p, a, partner);
  const d = p.docNotes || {};
  const L: string[] = [];
  L.push(`# ${p.name}`, '', `*Draft standard operating procedure generated from a ProcessMap model. Not an approved organisational procedure.*`, '');
  L.push('## Purpose', p.purpose || d.purpose || '—', '', '## Scope', p.scope || d.scope || '—', '');
  L.push('## Start and end conditions', `- Starts when: ${m.starts.join('; ') || '—'}`, `- Ends when: ${m.ends.join('; ') || '—'}`, '');
  L.push('## Responsible departments', ...m.depts.map((x) => `- ${x.name}${x.roles.length ? ` (${x.roles.join(', ')})` : ''}: ${x.steps} ${plural(x.steps, 'step')}`), '');
  L.push('## Process steps');
  for (const s of m.steps) {
    L.push(`${s.no}. **${s.n.label}** (${NODE_TYPE_LABEL[s.n.type]}${s.dept ? `, ${s.dept}` : ''}${s.n.role ? `, ${s.n.role}` : ''})${s.time ? ` — ${s.time}` : ''}`);
    if (s.n.description) L.push(`   ${s.n.description}`);
    for (const b of s.branches) L.push(`   - ${b}`);
  }
  L.push('', '## Systems used', ...(a.r.structure.systems.length ? a.r.structure.systems.map((x) => `- ${x}`) : ['—']), '');
  L.push('## Inputs and outputs', d.io || (m.outputs.length ? `Documents produced: ${m.outputs.join(', ')}` : '—'), '');
  L.push('## Identified issues', ...(a.findings.length ? a.findings.map((f) => `- **${f.title}**: ${f.what}`) : ['—']), '');
  L.push('## Proposed improvements', d.improvements || (m.changes.length ? m.changes.map((x) => `- ${x}`).join('\n') : '—'), '');
  L.push('---', 'Prepared with ProcessMap by Vision71. Figures are estimates based on the assumptions entered.');
  return L.join('\n');
}

export function DocumentView({ process: p }: { process: Process }) {
  const a = useAnalysis(p)!;
  const all = useStore((s) => s.processes);
  const partner = p.variant === 'current' ? (p.proposedId ? all[p.proposedId] : undefined) : p.baseId ? all[p.baseId] : undefined;
  const m = docModel(p, a, partner);
  const d = p.docNotes || {};
  const setNote = (k: string, v: string) => updateProcess(p.id, (x) => ({ ...x, docNotes: { ...(x.docNotes || {}), [k]: v } }), { coalesce: `doc.${k}` });
  const hpd = m.hpd;

  return (
    <ProcessShell process={p} view="document">
      <main className="page doc-page">
        <div className="doc-toolbar">
          <span className="draft-tag">Draft</span>
          <span className="muted">Generated from the process model and kept in step with it. Descriptive sections can be edited.</span>
          <span className="grow" />
          <button className="btn ghost sm" onClick={() => copyText(toMarkdown(p, a, partner))}>
            <I.copy size={15} /> Copy as text
          </button>
          <button
            className="btn sm"
            onClick={async () => {
              if (await saveFile(`${p.name.replace(/[^A-Za-z0-9 ._-]+/g, '')} - procedure draft.md`, toMarkdown(p, a, partner))) track('export_completed', { export_format: 'md' });
            }}
          >
            <I.export size={15} /> Download (.md)
          </button>
        </div>
        <article className="doc">
          <p className="doc-kicker">Standard operating procedure · draft outline</p>
          <h1>{p.name}</h1>
          <p className="doc-note">This document is generated automatically from a ProcessMap model. It is a draft and is not an approved organisational procedure.</p>

          <h2>Purpose</h2>
          <Editable label="Purpose" value={p.purpose || ''} placeholder="Why this process exists and what it must achieve." onChange={(v) => updateProcess(p.id, (x) => ({ ...x, purpose: v }), { coalesce: 'purpose' })} />
          <h2>Scope</h2>
          <Editable label="Scope" value={p.scope || ''} placeholder="Where the process begins and ends, and what it does not cover." onChange={(v) => updateProcess(p.id, (x) => ({ ...x, scope: v }), { coalesce: 'scope' })} />
          <h2>Start and end conditions</h2>
          <ul>
            <li>Starts when: {m.starts.join('; ') || <em>No start point defined</em>}</li>
            <li>Ends when: {m.ends.join('; ') || <em>No end point defined</em>}</li>
          </ul>
          <h2>Responsible departments</h2>
          {m.depts.length ? (
            <ul>
              {m.depts.map((x) => (
                <li key={x.name}>
                  <strong>{x.name}</strong>
                  {x.roles.length ? ` (${x.roles.join(', ')})` : ''}: {x.steps} step{x.steps === 1 ? '' : 's'}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">No departments assigned yet.</p>
          )}
          <h2>Process steps</h2>
          <ol className="doc-steps">
            {m.steps.map((s) => (
              <li key={s.n.id}>
                <div>
                  <strong>{s.n.label}</strong> <span className="muted">· {NODE_TYPE_LABEL[s.n.type]}{s.dept ? ` · ${s.dept}` : ''}{s.n.role ? ` · ${s.n.role}` : ''}</span>
                </div>
                {s.n.description && <p>{s.n.description}</p>}
                {s.time && <p className="muted small">{s.time}</p>}
                {s.branches.length > 0 && (
                  <ul>
                    {s.branches.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <h2>Decision points</h2>
          {m.steps.filter((s) => s.n.type === 'decision').length ? (
            <ul>
              {m.steps
                .filter((s) => s.n.type === 'decision')
                .map((s) => (
                  <li key={s.n.id}>
                    {s.n.label} — {s.branches.join('; ')}
                  </li>
                ))}
            </ul>
          ) : (
            <p className="muted">None.</p>
          )}
          <h2>Systems used</h2>
          <p>{a.r.structure.systems.join(', ') || '—'}</p>
          <h2>Inputs and outputs</h2>
          <Editable label="Inputs and outputs" value={d.io ?? (m.outputs.length ? `Documents produced: ${m.outputs.join(', ')}.` : '')} placeholder="Information and documents that enter and leave the process." onChange={(v) => setNote('io', v)} />
          <h2>Operational assumptions</h2>
          <div className="scroll">
            <table className="table small">
              <thead>
                <tr>
                  <th>Step</th>
                  <th className="r">Active</th>
                  <th className="r">Waiting</th>
                  <th className="r">People</th>
                  <th className="r">Rate/h</th>
                </tr>
              </thead>
              <tbody>
                {m.steps
                  .filter((s) => s.n.type !== 'decision')
                  .map((s) => (
                    <tr key={s.n.id}>
                      <td>{s.n.label}</td>
                      <td className="r num">{fmtDuration(toMinutes(s.n.active, hpd), hpd)}</td>
                      <td className="r num">{fmtDuration(toMinutes(s.n.waiting, hpd), hpd)}</td>
                      <td className="r num">{fmtNum(s.n.employees)}</td>
                      <td className="r num">{fmtMoney(rateFor(p, s.n), p.settings)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">Monthly volume: {fmtNum(p.settings.monthlyVolume)} · {p.settings.workingHoursPerDay} working hours per business day{p.isDemo ? ' · fictional demonstration assumptions' : ''}</p>
          <h2>Identified issues</h2>
          {a.findings.length ? (
            <ul>
              {a.findings.map((f) => (
                <li key={f.id}>
                  <strong>{f.title}.</strong> {f.what}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">None identified from the current assumptions.</p>
          )}
          <h2>Proposed improvements</h2>
          {m.changes.length > 0 && (
            <ul>
              {m.changes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
          <Editable label="Proposed improvements" value={d.improvements || ''} placeholder="Describe the improvements under consideration." onChange={(v) => setNote('improvements', v)} />
          <h2>Process diagram</h2>
          <Diagram process={p} className="doc-diagram" opts={{ compact: 5 }} />
          <p className="doc-foot">Prepared with ProcessMap by Vision71 · Draft</p>
        </article>
      </main>
    </ProcessShell>
  );
}
