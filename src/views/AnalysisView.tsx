import { useEffect, useState } from 'react';
import { track } from '../analytics';
import { metric, Stat, StatusBadge } from '../components/Metrics';
import { ProcessShell } from '../components/ProcessShell';
import { BarRow, Empty, Modal, toast } from '../components/ui';
import { buildEditedProcess, proposeProcessEdit } from '../ai/generateProcess';
import { stageProcessProposal } from '../ai/pendingProposal';
import { applyFix, canFix, describeFix } from '../engine/fixes';
import type { Finding } from '../engine/findings';
import type { Process } from '../engine/types';
import { NODE_TYPE_LABEL } from '../engine/types';
import { fmtDuration, fmtHours, fmtMoney, fmtNum, fmtPct, plural } from '../engine/units';
import { nav } from '../router';
import { duplicateProcess, getState, requestFocus, updateProcess } from '../store';
import { useAnalysis, type Analysis } from '../useAnalysis';

export function contributionRows(p: Process, a: Analysis) {
  return [...a.r.contributions.values()]
    .map((c) => {
      const n = p.nodes.find((x) => x.id === c.nodeId)!;
      const w = c.weight ?? 1;
      return {
        id: c.nodeId,
        n,
        weight: c.weight,
        active: c.own.active * w,
        waiting: c.own.waiting * w,
        elapsed: c.own.elapsed * w,
        labourH: (c.own.labourMin * w) / 60,
        cost: (c.own.labourCost + c.own.otherCost) * w,
      };
    })
    .filter((r) => r.n && !['start', 'end'].includes(r.n.type));
}

export function AnalysisView({ process: p }: { process: Process }) {
  const a = useAnalysis(p)!;
  const [costBy, setCostBy] = useState<'department' | 'activity'>('department');
  const [aiFinding, setAiFinding] = useState<Finding | null>(null);
  const [aiConsent, setAiConsent] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');

  async function prepareAiFix() {
    if (!aiFinding || !aiConsent || aiBusy) return;
    const finding = aiFinding;
    const instruction = [
      'Suggest a conservative, practical process-map change that addresses the finding below.',
      `Finding: ${finding.title}`,
      `Observation: ${finding.what}`,
      `Inputs: ${finding.inputs}`,
      `Why it matters: ${finding.why}`,
      `What should be investigated: ${finding.investigate}`,
      'Preserve the existing process steps and numeric assumptions unless a structural edit is necessary. Do not invent time, cost, volume, probabilities, savings, or business facts. Make no claim that a change is guaranteed to save time or money. Return a reviewable map suggestion only.',
    ].join('\n');
    setAiBusy(true);
    setAiError('');
    try {
      const payload = await proposeProcessEdit(p, instruction);
      const draft = buildEditedProcess(p, payload, instruction);
      const changed = JSON.stringify({ nodes: draft.nodes, edges: draft.edges }) !== JSON.stringify({ nodes: p.nodes, edges: p.edges });
      if (!changed) throw new Error('The AI could not suggest a concrete map change for this finding. Your process was left unchanged.');
      stageProcessProposal(p.id, draft, `AI suggestion for “${finding.title}”. ${payload.summary || 'Review the affected steps and connections before accepting.'}`);
      setAiFinding(null);
      setAiConsent(false);
      nav('map', p.id);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not prepare an AI process suggestion.');
    } finally {
      setAiBusy(false);
    }
  }
  const [impactBy, setImpactBy] = useState<'time' | 'cost'>('time');
  useEffect(() => track('analysis_opened', { view: 'dashboard' }), []);
  const hpd = p.settings.workingHoursPerDay;
  const rows = contributionRows(p, a);
  const unweighted = rows.some((r) => r.weight === null);
  const e = a.r.expected;
  const show = (ids: string[], key: string) => {
    requestFocus(ids, key);
    nav('map', p.id);
  };

  const deptCost = new Map<string, number>();
  for (const r of rows) {
    const k = r.n.departmentId ? p.departments.find((d) => d.id === r.n.departmentId)?.name ?? 'Unassigned' : 'Unassigned';
    deptCost.set(k, (deptCost.get(k) ?? 0) + r.cost);
  }
  const costRows = costBy === 'department' ? [...deptCost.entries()].map(([k, v]) => ({ id: k, label: k, v })) : rows.map((r) => ({ id: r.id, label: r.n.label, v: r.cost }));
  costRows.sort((x, y) => y.v - x.v);
  const maxCost = Math.max(0, ...costRows.map((r) => r.v));

  const timeRows = [...rows].filter((r) => r.elapsed > 0).sort((x, y) => y.elapsed - x.elapsed);
  const maxElapsed = Math.max(0, ...timeRows.map((r) => r.elapsed));
  const impact = [...rows].sort((x, y) => (impactBy === 'time' ? y.elapsed - x.elapsed : y.cost - x.cost)).slice(0, 6);

  return (
    <ProcessShell process={p} view="analysis">
      <main className="page analysis-page">
        <div className="page-head">
          <div>
            <h1>Process analysis</h1>
            <p className="muted">
              Calculated only from the assumptions in this process. {p.isDemo ? 'All figures are fictional demonstration assumptions, not industry benchmarks.' : ''}
            </p>
          </div>
          <StatusBadge a={a} />
        </div>

        <section className="kpis" aria-label="Summary">
          <Stat big label="Estimated cycle time" m={metric(a, p, 'cycle')} />
          <Stat big label="Monthly labour effort" m={metric(a, p, 'mlabour')} />
          <Stat big label="Monthly process cost" m={metric(a, p, 'mcost')} />
          <Stat big label="Waiting time proportion" m={metric(a, p, 'waitShare')} />
        </section>

        {a.r.status === 'none' ? (
          <Empty title="No operational assumptions" action={<button className="btn primary" onClick={() => nav('map', p.id)}>Open the process map</button>}>
            Add processing times and costs to understand how this process performs.
          </Empty>
        ) : (
          <div className="dash-grid">
            <section className="card">
              <h2>Where does the cycle time go?</h2>
              {e ? (
                <>
                  <div className="split-bar" role="img" aria-label={`Active ${fmtDuration(e.active, hpd)}, waiting ${fmtDuration(e.waiting, hpd)}`}>
                    <span className="seg-active" style={{ width: `${(e.active / Math.max(1, e.elapsed)) * 100}%` }} />
                    <span className="seg-wait" style={{ width: `${(e.waiting / Math.max(1, e.elapsed)) * 100}%` }} />
                  </div>
                  <div className="legend">
                    <span>
                      <i className="sw active" /> Active work {fmtDuration(e.active, hpd)}
                    </span>
                    <span>
                      <i className="sw wait" /> Waiting {fmtDuration(e.waiting, hpd)}
                    </span>
                  </div>
                </>
              ) : (
                <p className="muted">Branch probabilities are incomplete, so cycle time ranges from {fmtDuration(a.r.lo.elapsed, hpd)} to {fmtDuration(a.r.hi.elapsed, hpd)} depending on the path.</p>
              )}
              <div className="bars">
                {timeRows.slice(0, 8).map((r) => (
                  <BarRow key={r.id} label={r.n.label} value={r.elapsed} max={maxElapsed} display={fmtDuration(r.elapsed, hpd)} tone={r.waiting > r.active ? 'amber' : 'green'} onClick={() => show([r.id], `t-${r.id}`)} />
                ))}
              </div>
              <p className="fine">Elapsed time per request, including expected repeats. Amber bars are mostly waiting. Parallel steps overlap, so bars can add up to more than the cycle time.</p>
            </section>

            <section className="card">
              <div className="row spread">
                <h2>Cost breakdown</h2>
                <div className="seg sm" role="group" aria-label="Group cost by">
                  <button className={costBy === 'department' ? 'on' : ''} aria-pressed={costBy === 'department'} onClick={() => setCostBy('department')}>
                    Department
                  </button>
                  <button className={costBy === 'activity' ? 'on' : ''} aria-pressed={costBy === 'activity'} onClick={() => setCostBy('activity')}>
                    Activity
                  </button>
                </div>
              </div>
              {a.r.costComplete ? (
                <div className="bars">
                  {costRows
                    .filter((r) => r.v > 0)
                    .slice(0, 8)
                    .map((r) => (
                      <BarRow key={r.id} label={r.label} value={r.v} max={maxCost} display={fmtMoney(r.v, p.settings)} />
                    ))}
                </div>
              ) : (
                <p className="muted">Some activities are missing the information required for a complete estimate.</p>
              )}
              <p className="fine">Cost per request{unweighted ? ' per execution (branch probabilities incomplete)' : ', weighted by how often each step runs'}. Waiting time is not costed as labour.</p>
            </section>

            <section className="card span2">
              <div className="row spread">
                <h2>Highest-impact activities</h2>
                <div className="seg sm" role="group" aria-label="Rank by">
                  <button className={impactBy === 'time' ? 'on' : ''} aria-pressed={impactBy === 'time'} onClick={() => setImpactBy('time')}>
                    Time
                  </button>
                  <button className={impactBy === 'cost' ? 'on' : ''} aria-pressed={impactBy === 'cost'} onClick={() => setImpactBy('cost')}>
                    Cost
                  </button>
                </div>
              </div>
              <div className="scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>Type</th>
                      <th className="r">Runs per request</th>
                      <th className="r" title="Expected active time per request (incl. repeats)">Active (incl. repeats)</th>
                      <th className="r" title="Expected waiting time per request (incl. repeats)">Waiting (incl. repeats)</th>
                      <th className="r">Labour</th>
                      <th className="r">Cost / request</th>
                      <th className="r">Monthly cost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {impact.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <button className="link-btn" onClick={() => show([r.id], `i-${r.id}`)}>
                            {r.n.label}
                          </button>
                        </td>
                        <td>{NODE_TYPE_LABEL[r.n.type]}</td>
                        <td className="r num">{r.weight === null ? '—' : r.weight.toFixed(2)}</td>
                        <td className="r num">{fmtDuration(r.active, hpd)}</td>
                        <td className="r num">{fmtDuration(r.waiting, hpd)}</td>
                        <td className="r num">{fmtHours(r.labourH)}</td>
                        <td className="r num">{a.r.costComplete ? fmtMoney(r.cost, p.settings) : '—'}</td>
                        <td className="r num">{a.r.costComplete && p.settings.monthlyVolume !== null ? fmtMoney(r.cost * p.settings.monthlyVolume, p.settings) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="card span2">
              <h2>Potential improvement opportunities</h2>
              {a.findings.length === 0 ? (
                <p className="muted">No findings from the current assumptions.</p>
              ) : (
                <div className="finding-cards">
                  {a.findings.map((f) => (
                    <article key={f.id} className={`fcard ${f.level}`}>
                      <h3>{f.title}</h3>
                      <p>{f.what}</p>
                      <dl>
                        <dt>Based on</dt>
                        <dd>{f.inputs}</dd>
                        <dt>Why it may matter</dt>
                        <dd>{f.why}</dd>
                        <dt>Worth investigating</dt>
                        <dd>{f.investigate}</dd>
                      </dl>
                      <div className="row gap8 wrap" style={{ marginTop: 6 }}>
                        {f.nodeIds.length > 0 && (
                          <button className="link-btn sm" onClick={() => show(f.nodeIds, f.id)}>
                            Show on map
                          </button>
                        )}
                        {canFix(f) ? (
                          <button
                            className="btn sm"
                            title={describeFix(p, f).summary}
                            onClick={() => {
                              const current = p.variant === 'current' ? p : p.baseId ? getState().processes[p.baseId] ?? p : p;
                              let propId = current.proposedId && getState().processes[current.proposedId] ? current.proposedId : duplicateProcess(current.id, true);
                              if (!propId) return;
                              const prop = getState().processes[propId];
                              const res = applyFix(prop, f);
                              if (res.applied) {
                                updateProcess(propId, () => res.process);
                                toast(`Proposed change applied: ${res.summary}`);
                                nav('compare', propId);
                              } else {
                                toast(res.summary, 'warn');
                              }
                            }}
                          >
                            Show the fix
                          </button>
                        ) : (
                          <span className="muted small" title="Requires a business or structural decision">No automatic fix</span>
                        )}
                        {f.nodeIds.length > 0 && <button className="btn ghost sm" onClick={() => { setAiFinding(f); setAiConsent(false); setAiError(''); }}>Ask AI to draft a fix</button>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <p className="fine">Findings are rule-based observations. A long step is not necessarily a bottleneck: a bottleneck is a capacity constraint, identified only where capacity per day has been entered.</p>
            </section>

            <section className="card">
              <h2>Process structure</h2>
              <dl className="kv">
                <dt>Process steps</dt>
                <dd className="num">{a.r.structure.steps}</dd>
                <dt>Manual activities</dt>
                <dd className="num">{a.r.structure.manual}</dd>
                <dt>Approval points</dt>
                <dd className="num">{a.r.structure.approvals}</dd>
                <dt>Decision points</dt>
                <dd className="num">{a.r.structure.decisions}</dd>
                <dt>Departments</dt>
                <dd className="num">{a.r.structure.departments}</dd>
                <dt>Departmental handoffs</dt>
                <dd className="num">{a.r.structure.handoffs}</dd>
                <dt>Monthly volume</dt>
                <dd className="num">{fmtNum(p.settings.monthlyVolume)}</dd>
              </dl>
            </section>
            <section className="card">
              <h2>Systems used</h2>
              {a.r.structure.systems.length ? (
                <ul className="sys-list">
                  {a.r.structure.systems.map((s) => (
                    <li key={s}>
                      <span>{s}</span>
                      <span className="muted num">{(() => { const n = p.nodes.filter((x) => x.systems.includes(s)).length; return `${n} ${plural(n, 'step')}`; })()}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No systems recorded yet.</p>
              )}
              {e && (
                <p className="fine">
                  Per request: {fmtHours(e.labourMin / 60)} of labour across {fmtDuration(e.elapsed, hpd)} elapsed ({fmtPct((e.waiting / Math.max(1, e.elapsed)) * 100)} waiting).
                </p>
              )}
            </section>

            {(a.r.missing.length > 0 || a.issues.some((i) => i.level !== 'info')) && (
              <section className="card span2">
                <h2>What needs attention</h2>
                <ul className="plain">
                  {a.issues
                    .filter((i) => i.level !== 'info')
                    .map((i) => (
                      <li key={i.id} className={i.level === 'error' ? 'err' : ''}>
                        {i.message}
                      </li>
                    ))}
                  {[...a.missingByNode.entries()].map(([id, f]) => (
                    <li key={id}>
                      <strong>{p.nodes.find((n) => n.id === id)?.label}</strong>: missing {f.join(', ')}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        <div className="soft-cta wide">
          <strong>Interested in automating this process?</strong>
          <span>Vision71 Technologies can help you investigate custom software, integration and automation requirements.</span>
          <button className="btn ghost sm" onClick={() => nav('enquiry', p.id)}>
            Talk to Vision71
          </button>
        </div>
      </main>
      {aiFinding && <Modal title="Ask AI to draft a process change" onClose={() => { if (!aiBusy) { setAiFinding(null); setAiError(''); } }} footer={<><button className="btn ghost" disabled={aiBusy} onClick={() => setAiFinding(null)}>Cancel</button><button className="btn primary" disabled={!aiConsent || aiBusy} onClick={() => void prepareAiFix()}>{aiBusy ? 'Preparing draft…' : 'Prepare draft'}</button></>}>
        <p><strong>{aiFinding.title}</strong></p>
        <p className="muted">{aiFinding.what}</p>
        <div className="notice ai-privacy-notice"><strong>Before you send</strong><span>Your process steps, connections, and this finding will be sent securely to Vision71’s AI service for a draft suggestion. Do not continue with confidential or personal information. No savings are guaranteed.</span></div>
        <label className="ai-consent"><input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} /><span>I understand the process map and finding will be sent to the AI service.</span></label>
        {aiBusy && <p className="fine" role="status" aria-live="polite">The saved process is unchanged while the AI prepares a draft.</p>}
        {aiError && <div className="notice amber" role="alert">{aiError}</div>}
      </Modal>}
    </ProcessShell>
  );
}
