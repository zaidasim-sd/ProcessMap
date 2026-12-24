import { useEffect, useRef } from 'react';
import { track } from '../analytics';
import { diagramSVG } from '../components/Diagram';
import { I } from '../components/Icons';
import { metric } from '../components/Metrics';
import { ProcessShell } from '../components/ProcessShell';
import { saveFile } from '../components/ui';
import { compareRows, economics } from '../engine/compare';
import { emptyFinance, oneTimeOf, recurringOf } from '../engine/finance';
import type { Process } from '../engine/types';
import { fmtDuration, fmtHours, fmtMoney, fmtNum, fmtPct, plural } from '../engine/units';
import { useStore } from '../store';
import { analyse, useAnalysis } from '../useAnalysis';
import { contributionRows } from './AnalysisView';

export const REPORT_CSS = `
.rep{font-family:Montserrat,ui-sans-serif,system-ui,sans-serif;color:#202923;font-size:13px;line-height:1.5}
.rep .pg{background:#fff;max-width:820px;margin:0 auto 24px;padding:56px 64px;border:1px solid #E3E7E2;box-shadow:0 1px 2px rgba(32,41,35,.04)}
.rep header{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid #E3E7E2;padding-bottom:12px;margin-bottom:28px;font-size:11px;color:#77817A}
.rep h1{font-size:28px;line-height:1.15;margin:0 0 6px;letter-spacing:-.01em;font-weight:600}
.rep h2{font-size:15px;margin:32px 0 10px;font-weight:600}
.rep h2 span{color:#77817A;font-weight:500;margin-right:8px}
.rep p{margin:0 0 10px}
.rep .lead{font-size:14px;color:#4C5650}
.rep table{width:100%;border-collapse:collapse;font-size:12px;margin:6px 0 8px}
.rep th,.rep td{text-align:left;padding:7px 8px;border-bottom:1px solid #EDF0EC;vertical-align:top}
.rep th{font-weight:600;color:#4C5650;border-bottom-color:#D9DED8}
.rep .r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.rep .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:8px 0}
.rep .kpi{border:1px solid #E3E7E2;border-radius:6px;padding:12px}
.rep .kpi b{display:block;font-size:17px;font-weight:600;font-variant-numeric:tabular-nums;margin-top:4px}
.rep .kpi small{color:#77817A;font-size:11px}
.rep .fig{border:1px solid #E3E7E2;border-radius:6px;overflow:hidden;margin:8px 0}
.rep .fig svg{display:block;width:100%;height:auto}
.rep ul{margin:0 0 10px;padding-left:18px}
.rep li{margin:3px 0}
.rep .muted{color:#77817A}
.rep .note{font-size:11px;color:#77817A}
.rep footer{margin-top:36px;border-top:1px solid #E3E7E2;padding-top:10px;font-size:10.5px;color:#77817A;display:flex;justify-content:space-between}
@media (max-width:700px){.rep .pg{padding:28px 20px}.rep .kpis{grid-template-columns:1fr 1fr}}
@media print{.rep .pg{border:0;box-shadow:none;margin:0;padding:0}}
`;

export function ReportView({ process: p }: { process: Process }) {
  const a = useAnalysis(p)!;
  const all = useStore((s) => s.processes);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => track('report_previewed'), []);
  const current = p.variant === 'current' ? p : p.baseId ? all[p.baseId] : undefined;
  const proposed = current?.proposedId ? all[current.proposedId] : undefined;
  const ac = current ? (current.id === p.id ? a : analyse(current)) : null;
  const ap = proposed ? (proposed.id === p.id ? a : analyse(proposed)) : null;
  const rows = ac && ap ? compareRows(ac.r, ap.r) : null;
  const f = current?.finance ?? emptyFinance();
  const econ = ac && ap && current ? economics(ac.r, ap.r, { volume: f.volume ?? current.settings.monthlyVolume, realization: f.realization, otherBenefits: f.otherBenefits ?? 0, recurringMonthly: recurringOf(f), oneTime: oneTimeOf(f) }) : null;
  const hpd = p.settings.workingHoursPerDay;
  const m = (v: number | null | undefined) => fmtMoney(v ?? null, p.settings);
  const top = contributionRows(p, a)
    .sort((x, y) => y.elapsed - x.elapsed)
    .slice(0, 6);
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const svg = diagramSVG(p, { padding: 16, compact: 5 }).svg;
  const fmtCmp = (kind: string, v: number | null) => (v === null ? '—' : kind === 'time' ? fmtDuration(v, hpd) : kind === 'hours' ? fmtHours(v) : kind === 'money' ? m(v) : fmtNum(v));
  let sec = 0;
  const S = (t: string) => (
    <h2>
      <span>{++sec}</span>
      {t}
    </h2>
  );

  const download = async () => {
    if (!ref.current) return;
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${p.name.replace(/</g, '&lt;')} - process report</title><style>body{margin:0;background:#FAFAF8;padding:24px}${REPORT_CSS}</style></head><body>${ref.current.outerHTML}</body></html>`;
    if (await saveFile(`${p.name.replace(/[^A-Za-z0-9 ._-]+/g, '')} - report.html`, html)) track('export_completed', { export_format: 'report_html' });
  };

  return (
    <ProcessShell process={p} view="report">
      <main className="page report-page">
        <style>{REPORT_CSS}</style>
        <div className="doc-toolbar">
          <span className="draft-tag">Preview</span>
          <span className="muted">PDF export is not part of this prototype. Download the report as an HTML file and use your browser’s Print to save it as a PDF.</span>
          <span className="grow" />
          <button className="btn sm" onClick={download}>
            <I.export size={15} /> Download report (.html)
          </button>
        </div>
        <div className="rep" ref={ref}>
          <div className="pg">
            <header>
              <span>Process report</span>
              <span>{today}</span>
            </header>
            <h1>{p.name}</h1>
            <p className="lead">{p.description || 'Process overview, operational metrics and improvement analysis.'}</p>
            {S('Process overview')}
            <table>
              <tbody>
                <tr>
                  <th>Purpose</th>
                  <td>{p.purpose || '—'}</td>
                </tr>
                <tr>
                  <th>Scope</th>
                  <td>{p.scope || '—'}</td>
                </tr>
                <tr>
                  <th>Structure</th>
                  <td>
                    {a.r.structure.steps} {plural(a.r.structure.steps, 'step')} across {a.r.structure.departments} {plural(a.r.structure.departments, 'department')} · {a.r.structure.approvals} {plural(a.r.structure.approvals, 'approval')} · {a.r.structure.decisions} {plural(a.r.structure.decisions, 'decision')} · {a.r.structure.handoffs} departmental {plural(a.r.structure.handoffs, 'handoff')}
                  </td>
                </tr>
                <tr>
                  <th>Monthly volume</th>
                  <td>{fmtNum(p.settings.monthlyVolume)} requests</td>
                </tr>
                <tr>
                  <th>Estimate status</th>
                  <td>{a.r.status === 'complete' ? 'Complete estimate' : a.r.status === 'partial' ? 'Partial estimate: some inputs are missing' : 'Not calculated'}</td>
                </tr>
              </tbody>
            </table>
            {S('Process diagram')}
            <div className="fig" dangerouslySetInnerHTML={{ __html: svg }} />
            {S('Operational metrics')}
            <div className="kpis">
              {(
                [
                  ['Estimated cycle time', 'cycle'],
                  ['Labour per request', 'labour'],
                  ['Monthly process cost', 'mcost'],
                  ['Waiting proportion', 'waitShare'],
                ] as const
              ).map(([l, k]) => {
                const v = metric(a, p, k);
                return (
                  <div className="kpi" key={k}>
                    <small>{l}</small>
                    <b>{v.text}</b>
                    {v.note && <small>{v.note}</small>}
                  </div>
                );
              })}
            </div>
            <p className="note">Annual process cost: {metric(a, p, 'acost').text}. Monthly labour effort: {metric(a, p, 'mlabour').text}.</p>
            {S('Time and cost breakdown')}
            <table>
              <thead>
                <tr>
                  <th>Step</th>
                  <th className="r">Active</th>
                  <th className="r">Waiting</th>
                  <th className="r">Cost per request</th>
                </tr>
              </thead>
              <tbody>
                {top.map((r) => (
                  <tr key={r.id}>
                    <td>{r.n.label}</td>
                    <td className="r">{fmtDuration(r.active, hpd)}</td>
                    <td className="r">{fmtDuration(r.waiting, hpd)}</td>
                    <td className="r">{a.r.costComplete ? m(r.cost) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">The six steps contributing most elapsed time, weighted by how often each runs.</p>
            {S('Potential bottlenecks and findings')}
            {a.findings.length ? (
              <ul>
                {a.findings.map((x) => (
                  <li key={x.id}>
                    <strong>{x.title}.</strong> {x.what} <span className="muted">Based on: {x.inputs}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No findings from the current assumptions.</p>
            )}
            {S('Current and proposed comparison')}
            {rows && current ? (
              <table>
                <thead>
                  <tr>
                    <th>Measure</th>
                    <th className="r">Current</th>
                    <th className="r">Proposed</th>
                    <th className="r">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td>{r.label}</td>
                      <td className="r">{fmtCmp(r.kind, r.current)}</td>
                      <td className="r">{fmtCmp(r.kind, r.proposed)}</td>
                      <td className="r">{r.pct === null ? (r.abs === null ? '—' : fmtCmp(r.kind, r.abs)) : `${r.pct > 0 ? '+' : ''}${fmtPct(r.pct)}`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="muted">No proposed process has been created yet.</p>
            )}
            {S('Financial impact assessment')}
            {econ && econ.fin ? (
              <table>
                <tbody>
                  <tr>
                    <th>One-time implementation cost</th>
                    <td className="r">{m(econ.oneTime)}</td>
                  </tr>
                  <tr>
                    <th>Labour capacity released</th>
                    <td className="r">{fmtHours(econ.releasedHoursMonthly)} per month</td>
                  </tr>
                  <tr>
                    <th>Gross modelled labour value</th>
                    <td className="r">{m(econ.grossLabourValueMonthly)} per month</td>
                  </tr>
                  <tr>
                    <th>Realisable cash savings ({econ.realization}%)</th>
                    <td className="r">{m(econ.realizableMonthly)} per month</td>
                  </tr>
                  <tr>
                    <th>Recurring costs</th>
                    <td className="r">{m(econ.recurringMonthly)} per month</td>
                  </tr>
                  <tr>
                    <th>Net monthly financial benefit</th>
                    <td className="r">{m(econ.fin.netMonthly)}</td>
                  </tr>
                  <tr>
                    <th>Payback period</th>
                    <td className="r">{econ.fin.paybackMonths === null ? 'Not achieved under these assumptions' : `${econ.fin.paybackMonths.toFixed(1)} months`}</td>
                  </tr>
                  <tr>
                    <th>First-year net financial benefit</th>
                    <td className="r">{m(econ.fin.firstYearNet)}</td>
                  </tr>
                  <tr>
                    <th>Simple first-year ROI</th>
                    <td className="r">{econ.fin.roiPct === null ? '—' : fmtPct(econ.fin.roiPct)}</td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <p className="muted">{econ?.reason || 'Financial assumptions have not been entered.'}</p>
            )}
            {S('Assumptions and limitations')}
            <ul>
              <li>All figures are calculated deterministically from the assumptions entered in the process model{p.isDemo ? ', which are fictional demonstration values and not industry benchmarks' : ''}.</li>
              <li>Times are working time, based on {p.settings.workingHoursPerDay} hours per business day. Waiting time is not costed as labour.</li>
              <li>Where branch probabilities are entered, results are expected values. Loops are limited to the stated maximum repeats.</li>
              <li>The financial assessment assumes immediate full implementation and excludes discounting, tax and inflation. It is not a guarantee of financial returns.</li>
              <li>ProcessMap models processes. It does not execute them.</li>
            </ul>
            <footer>
              <span>ProcessMap by Vision71</span>
              <span>Illustrative estimates · {today}</span>
            </footer>
          </div>
        </div>
      </main>
    </ProcessShell>
  );
}
