import { useEffect, useId, useState } from 'react';
import { track } from '../analytics';
import { Diagram } from '../components/Diagram';
import { I } from '../components/Icons';
import { ProcessShell } from '../components/ProcessShell';
import { Empty, NumField } from '../components/ui';
import { compareRows, calcScenario, economics, type CompareRow } from '../engine/compare';
import { diffConnections, diffProcesses } from '../engine/fixes';
import { emptyFinance, oneTimeOf, recurringOf } from '../engine/finance';
import type { FinanceInputs, Process, ScenarioDef } from '../engine/types';
import { fmtDuration, fmtHours, fmtMoney, fmtNum, fmtPct } from '../engine/units';
import { scenarioDefaults } from '../data/templates';
import { nav } from '../router';
import { duplicateProcess, getState, requestFocus, updateProcess, useStore } from '../store';
import type { Analysis } from '../useAnalysis';
import { useAnalysis } from '../useAnalysis';

function fmtRow(r: CompareRow, v: number | null, p: Process) {
  if (v === null) return 'Not calculated';
  if (r.kind === 'time') return fmtDuration(v, p.settings.workingHoursPerDay);
  if (r.kind === 'hours') return fmtHours(v);
  if (r.kind === 'money') return fmtMoney(v, p.settings);
  return fmtNum(v);
}

function Change({ r, p }: { r: CompareRow; p: Process }) {
  if (r.abs === null) return <span className="muted">—</span>;
  if (Math.abs(r.abs) < 1e-9) return <span className="muted">No change</span>;
  const down = r.abs < 0;
  const absTxt = r.kind === 'time' ? fmtDuration(Math.abs(r.abs), p.settings.workingHoursPerDay) : r.kind === 'hours' ? fmtHours(Math.abs(r.abs)) : r.kind === 'money' ? fmtMoney(Math.abs(r.abs), p.settings) : fmtNum(Math.abs(r.abs));
  return (
    <span className={`chg ${down ? 'down' : 'up'}`}>
      <span aria-hidden="true">{down ? '↓' : '↑'}</span> {down ? 'Reduction' : 'Increase'} of {absTxt}
      {r.pct !== null ? ` (${fmtPct(Math.abs(r.pct))})` : r.current === 0 ? ' (no % from a zero baseline)' : ''}
    </span>
  );
}

function Slider({ label, value, onChange, min, max, step = 1, suffix, help }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix: string; help?: string }) {
  const id = useId();
  return (
    <div className="slider">
      <div className="row spread">
        <label htmlFor={id}>{label}</label>
        <span className="inputwrap tiny">
          <input
            aria-label={`${label} value`}
            inputMode="decimal"
            value={value}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (!Number.isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
            }}
          />
          <span className="affix">{suffix}</span>
        </span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      {help && <small className="muted">{help}</small>}
    </div>
  );
}

function CalcIssues({ items }: { items: { p: Process; a: Analysis }[] }) {
  const rows = items.flatMap(({ p, a }) => [
    ...a.r.issues.map((i, k) => ({ key: `${p.id}-${k}`, p, text: i.message, ids: i.nodeIds.length ? i.nodeIds : p.edges.filter((e) => i.edgeIds.includes(e.id)).map((e) => e.source) })),
    ...(a.r.missing.length ? [{ key: `${p.id}-m`, p, text: `${a.missingByNode.size} step${a.missingByNode.size > 1 ? 's are' : ' is'} missing inputs needed for a complete estimate.`, ids: [...a.missingByNode.keys()] }] : []),
  ]);
  if (!rows.length) return null;
  return (
    <div className="notice amber calc-issues">
      <I.info size={16} />
      <div>
        <strong>Some results cannot be calculated yet.</strong>
        <ul>
          {rows.map((r) => (
            <li key={r.key}>
              <span className="muted">{r.p.variant === 'proposed' ? 'Proposed' : 'Current'}:</span> {r.text}{' '}
              <button className="link-btn sm" onClick={() => { requestFocus(r.ids, r.key); nav('map', r.p.id); }}>
                Fix on map
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CompareView({ process }: { process: Process }) {
  const all = useStore((s) => s.processes);
  const current = process.variant === 'current' ? process : process.baseId ? all[process.baseId] : undefined;
  const proposed = current?.proposedId ? all[current.proposedId] : undefined;
  const [tab, setTab] = useState<'compare' | 'finance' | 'scenarios'>('compare');
  const [mobileSide, setMobileSide] = useState<'current' | 'proposed'>('current');
  useEffect(() => track('comparison_opened'), []);
  useEffect(() => {
    if (tab === 'finance') track('roi_opened');
  }, [tab]);
  const ac = useAnalysis(current);
  const ap = useAnalysis(proposed);

  if (!current || !proposed || !ac || !ap) {
    return (
      <ProcessShell process={process} view="compare">
        <main className="page">
          <Empty
            title="No comparison available"
            action={
              <button
                className="btn primary"
                onClick={() => {
                  const base = current ?? process;
                  const id = duplicateProcess(base.id, true);
                  track('process_duplicated');
                  if (id) nav('map', id);
                }}
              >
                Duplicate as a proposed process
              </button>
            }
          >
            Duplicate your current process to explore an alternative. The copy is linked as the proposed process, so the two can be compared side by side.
          </Empty>
        </main>
      </ProcessShell>
    );
  }

  const rows = compareRows(ac.r, ap.r);
  const diffs = diffProcesses(current, proposed).filter((d) => d.status !== 'unchanged');
  const edgeDiffs = diffConnections(current, proposed);
  const currentChangedIds = new Set([...diffs.flatMap((d) => d.before ? [d.before.id] : []), ...edgeDiffs.flatMap((d) => d.before ? [d.before.source, d.before.target] : [])]);
  const proposedChangedIds = new Set([...diffs.flatMap((d) => d.after ? [d.after.id] : []), ...edgeDiffs.flatMap((d) => d.after ? [d.after.source, d.after.target] : [])]);
  const currentChangedEdges = new Set(edgeDiffs.flatMap((d) => d.before ? [d.before.id] : []));
  const proposedChangedEdges = new Set(edgeDiffs.flatMap((d) => d.after ? [d.after.id] : []));
  const f: FinanceInputs = current.finance ?? emptyFinance();
  const setF = (patch: Partial<FinanceInputs>, key: string) => updateProcess(current.id, (x) => ({ ...x, finance: { ...(x.finance ?? emptyFinance()), ...patch } }), { coalesce: `fin.${key}` });
  const volume = f.volume ?? current.settings.monthlyVolume;
  const econ = economics(ac.r, ap.r, { volume, realization: f.realization, otherBenefits: f.otherBenefits ?? 0, recurringMonthly: recurringOf(f), oneTime: oneTimeOf(f) });
  const money = (v: number | null | undefined) => fmtMoney(v ?? null, current.settings);

  return (
    <ProcessShell process={process} view="compare">
      <main className="page compare-page">
        <div className="page-head">
          <div>
            <h1>Compare processes</h1>
            <p className="muted">Current process against a proposed alternative. Proposed improvements are modelled, not implemented. A proposal is not assumed to be better.</p>
          </div>
          <div className="seg" role="tablist" aria-label="Comparison views">
            {(
              [
                ['compare', 'Comparison'],
                ['finance', 'Financial impact'],
                ['scenarios', 'Scenarios'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {tab === 'compare' && (
          <>
            <div className="seg mobile-only" role="group" aria-label="Show version">
              <button className={mobileSide === 'current' ? 'on' : ''} onClick={() => setMobileSide('current')}>
                Current
              </button>
              <button className={mobileSide === 'proposed' ? 'on' : ''} onClick={() => setMobileSide('proposed')}>
                Proposed
              </button>
            </div>
            <div className="side-by-side">
              {[current, proposed].map((x) => (
                <section key={x.id} className={`card diag-card ${x.variant === mobileSide ? 'm-show' : 'm-hide'}`}>
                  <div className="row spread">
                    <h2>
                      {x.variant === 'current' ? 'Current process' : 'Proposed process'}
                    </h2>
                    <button className="btn ghost sm" onClick={() => nav('map', x.id)}>
                      Edit
                    </button>
                  </div>
                  <Diagram
                    process={x}
                    className="mini"
                    opts={{
                      showMeta: true,
                      compact: 4,
                      highlight: x.variant === 'current' ? currentChangedIds : proposedChangedIds,
                      highlightEdges: x.variant === 'current' ? currentChangedEdges : proposedChangedEdges,
                    }}
                  />
                </section>
              ))}
            </div>
            <p className="fine compare-map-key">Amber outlines and connectors identify changed elements in each version.</p>
            <section className="card">
              <div className="row spread wrap">
                <h2>What changed</h2>
                <div className="legend" style={{ margin: 0 }}>
                  <span><i className="sw" style={{ background: '#294c3d' }} /> Added</span>
                  <span><i className="sw" style={{ background: '#d9b45f' }} /> Modified</span>
                  <span><i className="sw" style={{ background: '#9b3b2c' }} /> Removed</span>
                </div>
              </div>
              {diffs.length === 0 ? <p className="muted">No step-level differences detected between current and proposed processes.</p> : (
                <div className="scroll">
                  <table className="table small">
                    <thead>
                      <tr>
                        <th>Step</th>
                        <th>Change</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {diffs.map((d) => (
                        <tr key={d.before?.id ?? d.after?.id ?? `${d.status}-${d.label}`}>
                          <td><strong>{d.label}</strong></td>
                          <td>
                            <span className={`tag ${d.status === 'added' ? '' : d.status === 'modified' ? 'amber' : ''}`} style={d.status === 'added' ? { background: 'var(--green)', color: 'var(--accent)' } : d.status === 'removed' ? { background: 'var(--red)', color: 'var(--red-ink)' } : undefined}>
                              {d.status === 'added' ? 'Added' : d.status === 'modified' ? 'Changed' : 'Removed'}
                            </span>
                          </td>
                          <td className="muted">{d.changes.join(' · ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {edgeDiffs.length > 0 && (
                <div className="compare-connection-diffs">
                  <h3>Connection changes</h3>
                  <div className="scroll">
                    <table className="table small">
                      <thead><tr><th>Connection</th><th>Change</th><th>Details</th></tr></thead>
                      <tbody>
                        {edgeDiffs.map((d) => <tr key={d.id}><td><strong>{d.label}</strong></td><td><span className={`tag ${d.status === 'added' ? '' : d.status === 'modified' ? 'amber' : ''}`}>{d.status === 'modified' ? 'Changed' : d.status === 'added' ? 'Added' : 'Removed'}</span></td><td className="muted">{d.changes.join(' · ')}</td></tr>)}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
            <section className="card">
              <h2>Operational comparison</h2>
              <CalcIssues items={[{ p: current, a: ac }, { p: proposed, a: ap }]} />
              <div className="scroll">
                <table className="table compare-table">
                  <thead>
                    <tr>
                      <th>Measure</th>
                      <th className="r">Current</th>
                      <th className="r">Proposed</th>
                      <th>Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.key}>
                        <td>{r.label}</td>
                        <td className="r num">{fmtRow(r, r.current, current)}</td>
                        <td className="r num">{fmtRow(r, r.proposed, current)}</td>
                        <td>
                          <Change r={r} p={current} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="fine">
                Both processes use their own assumptions. {current.isDemo ? 'All figures are fictional demonstration assumptions.' : ''} Cost figures appear only when every step has the inputs needed.
              </p>
              <div className="row gap8 wrap">
                <button className="btn" onClick={() => setTab('finance')}>
                  Estimate the financial impact <I.arrowRight size={15} />
                </button>
              </div>
            </section>
          </>
        )}

        {tab === 'finance' && (
          <div className="fin-grid">
            <section className="card">
              <h2>Implementation assumptions</h2>
              <p className="muted">
                Enter what the proposed change would cost, in {current.settings.currency === 'CUSTOM' ? current.settings.customCurrencySymbol || 'your currency' : current.settings.currency}. Leave a field empty if it does not apply.
                {current.isDemo ? ' The values shown are fictional demonstration assumptions.' : ''}
              </p>
              <h3 className="sub">One-time costs</h3>
              <div className="grid2">
                <NumField label="Implementation" value={f.implementation} onChange={(v) => setF({ implementation: v }, 'impl')} />
                <NumField label="Software development" value={f.development} onChange={(v) => setF({ development: v }, 'dev')} />
                <NumField label="Integration" value={f.integration} onChange={(v) => setF({ integration: v }, 'int')} />
                <NumField label="Training" value={f.training} onChange={(v) => setF({ training: v }, 'tr')} />
                <NumField label="Migration" value={f.migration} onChange={(v) => setF({ migration: v }, 'mig')} />
              </div>
              <h3 className="sub">Recurring monthly costs</h3>
              <div className="grid2">
                <NumField label="Software subscriptions" value={f.software} onChange={(v) => setF({ software: v }, 'sw')} />
                <NumField label="Hosting" value={f.hosting} onChange={(v) => setF({ hosting: v }, 'host')} />
                <NumField label="Maintenance" value={f.maintenance} onChange={(v) => setF({ maintenance: v }, 'maint')} />
                <NumField label="Other recurring" value={f.otherRecurring} onChange={(v) => setF({ otherRecurring: v }, 'or')} />
              </div>
              <h3 className="sub">Benefits</h3>
              <div className="grid2">
                <NumField label="Expected monthly volume" step={1} value={f.volume} placeholder={current.settings.monthlyVolume !== null ? `${current.settings.monthlyVolume} (process)` : 'Not set'} onChange={(v) => setF({ volume: v }, 'vol')} />
                <NumField label="Cash realisation of labour value" suffix="%" max={100} value={f.realization} hint="Released time rarely reduces payroll one-for-one." onChange={(v) => setF({ realization: v }, 'real')} />
              </div>
              <NumField label="Other monthly benefits" value={f.otherBenefits} hint="Only benefits you can explain, for example avoided late-payment fees." onChange={(v) => setF({ otherBenefits: v }, 'ob')} />
            </section>

            <section className="card fin-results" aria-live="polite">
              <h2>Financial impact</h2>
              {econ.releasedHoursMonthly === null ? (
                <>
                  <Empty title="Not calculated">{econ.reason}</Empty>
                  <CalcIssues items={[{ p: current, a: ac }, { p: proposed, a: ap }]} />
                </>
              ) : (
                <>
                  <dl className="fin-list">
                    <div>
                      <dt>Labour capacity released</dt>
                      <dd className="num">
                        {fmtHours(econ.releasedHoursMonthly)} / month · {fmtHours(econ.releasedHoursAnnual)} / year
                      </dd>
                      <small>
                        ({fmtHours(econ.currentLabourHrsTxn)} − {fmtHours(econ.proposedLabourHrsTxn)}) per request × {fmtNum(econ.volume)} requests
                      </small>
                    </div>
                    <div>
                      <dt>Gross modelled labour value</dt>
                      <dd className="num">{money(econ.grossLabourValueMonthly)} / month</dd>
                      <small>Released hours valued at each step’s labour rate. This is time, not cash.</small>
                    </div>
                    <div>
                      <dt>Realisable cash savings</dt>
                      <dd className="num">{econ.realizableMonthly === null ? 'Enter a realisation %' : `${money(econ.realizableMonthly)} / month`}</dd>
                      <small>{econ.realization === null ? 'How much of the labour value will become actual savings?' : `${econ.realization}% of the gross labour value`}</small>
                    </div>
                    {econ.directCostChangeMonthly ? (
                      <div>
                        <dt>Change in other direct costs</dt>
                        <dd className="num">{money(econ.directCostChangeMonthly)} / month</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt>Recurring costs</dt>
                      <dd className="num">{money(econ.recurringMonthly)} / month</dd>
                    </div>
                    <div className="strong">
                      <dt>Net monthly financial benefit</dt>
                      <dd className="num">{econ.fin ? money(econ.fin.netMonthly) : '—'}</dd>
                    </div>
                    <div className="strong">
                      <dt>Payback period</dt>
                      <dd className="num">{econ.fin ? (econ.fin.paybackMonths === null ? 'Not achieved under these assumptions' : econ.oneTime === 0 ? 'Immediate (no one-time cost)' : `${econ.fin.paybackMonths.toFixed(1)} months`) : '—'}</dd>
                      <small>One-time cost {money(econ.oneTime)} ÷ net monthly benefit</small>
                    </div>
                    <div>
                      <dt>First-year net financial benefit</dt>
                      <dd className="num">{econ.fin ? money(econ.fin.firstYearNet) : '—'}</dd>
                      <small>12 × net monthly benefit − one-time cost</small>
                    </div>
                    <div>
                      <dt>Simple first-year ROI</dt>
                      <dd className="num">{econ.fin ? (econ.fin.roiPct === null ? 'Not defined without an investment' : fmtPct(econ.fin.roiPct)) : '—'}</dd>
                    </div>
                  </dl>
                  {econ.reason && !econ.ready && <p className="notice amber">{econ.reason}</p>}
                </>
              )}
              <details className="limits" open>
                <summary>Assumptions and limitations</summary>
                <ul>
                  <li>Assumes the proposed process is fully in place from the first month. No ramp-up is modelled.</li>
                  <li>Time saved is not the same as cash saved. Only the realisation percentage you enter is counted as savings; the rest is additional capacity.</li>
                  <li>Waiting time is not valued as labour.</li>
                  <li>No discounting, tax, financing or inflation is included.</li>
                  <li>These are illustrative estimates from your inputs, not guaranteed financial returns.</li>
                </ul>
              </details>
              <div className="soft-cta">
                <strong>Interested in automating this process?</strong>
                <span>Vision71 Technologies can help scope the software, integration and automation behind a proposal like this.</span>
                <button className="link-btn" onClick={() => nav('enquiry', current.id)}>
                  Talk to Vision71
                </button>
              </div>
            </section>
          </div>
        )}

        {tab === 'scenarios' && <Scenarios current={current} proposed={proposed} f={f} />}
      </main>
    </ProcessShell>
  );
}

const SC_LABEL: Record<ScenarioDef['id'], string> = { conservative: 'Conservative', base: 'Base case', optimistic: 'Optimistic' };

function Scenarios({ current, proposed, f }: { current: Process; proposed: Process; f: FinanceInputs }) {
  const scs = current.scenarios ?? scenarioDefaults();
  const [active, setActive] = useState<ScenarioDef['id']>('base');
  const setSc = (id: ScenarioDef['id'], patch: Partial<ScenarioDef>, key: string) =>
    updateProcess(current.id, (x) => ({ ...x, scenarios: (x.scenarios ?? scenarioDefaults()).map((s) => (s.id === id ? { ...s, ...patch } : s)) }), { coalesce: `sc.${id}.${key}` });
  const results = scs.map((s) => {
    if (!s.defined) return { s, r: null };
    const vol = s.volume ?? f.volume ?? current.settings.monthlyVolume;
    const { c, p } = calcScenario(current, proposed, { ...s, volume: vol });
    const e = economics(c, p, {
      volume: vol,
      realization: s.realization ?? f.realization,
      otherBenefits: f.otherBenefits ?? 0,
      recurringMonthly: s.recurringCost ?? recurringOf(f),
      oneTime: s.implementationCost ?? oneTimeOf(f),
      adoption: s.adoption,
    });
    return { s, r: { c, p, e, vol } };
  });
  const cur = scs.find((s) => s.id === active)!;
  const hpd = current.settings.workingHoursPerDay;
  const money = (v: number | null | undefined) => fmtMoney(v ?? null, current.settings);
  void getState;

  return (
    <div className="scen">
      <section className="card">
        <div className="row spread wrap">
          <h2>Scenario assumptions</h2>
          <div className="seg" role="tablist" aria-label="Scenario">
            {scs.map((s) => (
              <button key={s.id} role="tab" aria-selected={active === s.id} className={active === s.id ? 'on' : ''} onClick={() => setActive(s.id)}>
                {SC_LABEL[s.id]}
                {!s.defined && <span className="muted"> · not defined</span>}
              </button>
            ))}
          </div>
        </div>
        {!cur.defined ? (
          <Empty
            title={`${SC_LABEL[cur.id]} scenario not defined`}
            action={
              <button className="btn" onClick={() => setSc(cur.id, { ...scs.find((s) => s.id === 'base')!, id: cur.id, defined: true }, 'def')}>
                Define from the base case
              </button>
            }
          >
            ProcessMap does not invent scenario assumptions. Start from a copy of the base case and adjust it.
          </Empty>
        ) : (
          <div className="slider-grid">
            <NumField label="Monthly volume" step={1} value={cur.volume} placeholder={`${f.volume ?? current.settings.monthlyVolume ?? '—'} (from model)`} onChange={(v) => setSc(cur.id, { volume: v }, 'vol')} />
            <Slider label="Labour rate change" suffix="%" min={-50} max={100} value={cur.labourRateChange} onChange={(v) => setSc(cur.id, { labourRateChange: v }, 'lr')} help="Applied to both processes." />
            <Slider label="Processing time change" suffix="%" min={-90} max={200} value={cur.processingTimeChange} onChange={(v) => setSc(cur.id, { processingTimeChange: v }, 'pt')} help="Proposed process active time." />
            <Slider label="Waiting time change" suffix="%" min={-90} max={200} value={cur.waitingTimeChange} onChange={(v) => setSc(cur.id, { waitingTimeChange: v }, 'wt')} help="Proposed process waiting time." />
            <Slider label="Rework rate change" suffix="pts" min={-30} max={30} value={cur.reworkChange} onChange={(v) => setSc(cur.id, { reworkChange: v }, 'rw')} help="Added to each proposed step’s rework probability." />
            <Slider label="Automation adoption" suffix="%" min={0} max={100} value={cur.adoption} onChange={(v) => setSc(cur.id, { adoption: v }, 'ad')} help="Share of the modelled labour improvement achieved." />
            <Slider label="Realisation of labour savings" suffix="%" min={0} max={100} value={cur.realization ?? f.realization ?? 0} onChange={(v) => setSc(cur.id, { realization: v }, 're')} />
            <NumField label="Implementation cost" value={cur.implementationCost} placeholder={`${oneTimeOf(f)} (from financial impact)`} onChange={(v) => setSc(cur.id, { implementationCost: v }, 'ic')} />
            <NumField label="Recurring monthly cost" value={cur.recurringCost} placeholder={`${recurringOf(f)} (from financial impact)`} onChange={(v) => setSc(cur.id, { recurringCost: v }, 'rc')} />
          </div>
        )}
      </section>
      <section className="card" aria-live="polite">
        <h2>Scenario outcomes</h2>
        <div className="scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Outcome</th>
                {results.map(({ s }) => (
                  <th key={s.id} className={`r${s.id === active ? ' hi' : ''}`}>
                    {SC_LABEL[s.id]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ['Monthly volume', (r) => fmtNum(r.vol)],
                  ['Proposed cycle time', (r) => (r.p.expected ? fmtDuration(r.p.expected.elapsed, hpd) : '—')],
                  ['Monthly cost, current', (r) => money(r.c.monthly.cost)],
                  ['Monthly cost, proposed (full adoption)', (r) => money(r.p.monthly.cost)],
                  ['Labour released per month', (r) => fmtHours(r.e.releasedHoursMonthly)],
                  ['Net monthly benefit', (r) => (r.e.fin ? money(r.e.fin.netMonthly) : '—')],
                  ['Payback', (r) => (r.e.fin ? (r.e.fin.paybackMonths === null ? 'Not achieved' : `${r.e.fin.paybackMonths.toFixed(1)} months`) : '—')],
                  ['First-year net benefit', (r) => (r.e.fin ? money(r.e.fin.firstYearNet) : '—')],
                  ['Simple first-year ROI', (r) => (r.e.fin ? (r.e.fin.roiPct === null ? '—' : fmtPct(r.e.fin.roiPct)) : '—')],
                ] as [string, (r: NonNullable<(typeof results)[number]['r']>) => string][]
              ).map(([label, fn]) => (
                <tr key={label}>
                  <td>{label}</td>
                  {results.map(({ s, r }) => (
                    <td key={s.id} className={`r num${s.id === active ? ' hi' : ''}`}>
                      {r ? fn(r) : <span className="muted">Not defined</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {results.some((x) => x.r && !x.r.e.ready && x.r.e.reason) && <p className="notice amber">{results.find((x) => x.r && !x.r.e.ready)!.r!.e.reason}</p>}
        <p className="fine">Scenarios recalculate both process models with your adjustments. They are illustrative and not forecasts.</p>
      </section>
    </div>
  );
}
