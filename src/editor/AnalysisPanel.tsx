import { I } from '../components/Icons';
import { metric, Stat, StatusBadge } from '../components/Metrics';
import type { Process } from '../engine/types';
import { nav } from '../router';
import type { Analysis } from '../useAnalysis';

export function AnalysisPanel({ p, a, onFocus, focused }: { p: Process; a: Analysis; onFocus: (ids: string[], key: string) => void; focused: string | null }) {
  const label = (id: string) => p.nodes.find((n) => n.id === id)?.label || '';
  const errors = a.issues.filter((i) => i.level === 'error');
  const warnings = a.issues.filter((i) => i.level === 'warning');
  const missingNodes = [...a.missingByNode.entries()];
  return (
    <div className="props analysis-panel">
      <div className="props-title spread">
        <span>Process analysis</span>
        <StatusBadge a={a} />
      </div>
      <div className="stat-grid">
        <Stat label="Estimated cycle time" m={metric(a, p, 'cycle')} />
        <Stat label="Waiting share" m={metric(a, p, 'waitShare')} />
        <Stat label="Labour per request" m={metric(a, p, 'labour')} />
        <Stat label="Cost per request" m={metric(a, p, 'cost')} />
        <Stat label="Monthly labour" m={metric(a, p, 'mlabour')} />
        <Stat label="Monthly cost" m={metric(a, p, 'mcost')} />
      </div>
      <p className="fine">
        {a.r.structure.steps} steps · {a.r.structure.approvals} approvals · {a.r.structure.decisions} decisions · {a.r.structure.handoffs} handoffs. Figures are illustrative, calculated only from the assumptions entered.
      </p>

      {a.r.status === 'none' && (
        <div className="empty small">
          <h3>No operational assumptions yet</h3>
          <p>Add processing times and costs to understand how this process performs.</p>
        </div>
      )}

      {(errors.length > 0 || warnings.length > 0 || a.r.issues.length > 0) && (
        <section className="a-sec">
          <h3>Needs attention</h3>
          <ul className="issue-list">
            {[...errors, ...warnings].map((i) => (
              <li key={i.id}>
                <button className={`issue ${i.level}${focused === i.id ? ' on' : ''}`} onClick={() => onFocus(i.nodeIds, i.id)} disabled={!i.nodeIds.length}>
                  {i.level === 'error' ? <I.alert size={15} /> : <I.info size={15} />}
                  <span>{i.message}</span>
                </button>
              </li>
            ))}
            {a.r.issues
              .filter((x) => x.kind !== 'probabilities' || !warnings.some((w) => w.nodeIds[0] === x.nodeIds[0]))
              .map((x, k) => (
                <li key={`ci${k}`}>
                  <button className={`issue warning${focused === `ci${k}` ? ' on' : ''}`} onClick={() => onFocus(x.nodeIds.length ? x.nodeIds : p.edges.filter((e) => x.edgeIds.includes(e.id)).map((e) => e.source), `ci${k}`)}>
                    <I.info size={15} />
                    <span>{x.message}</span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      )}

      {missingNodes.length > 0 && (
        <section className="a-sec">
          <h3>Incomplete analysis</h3>
          <p className="muted">Some activities are missing the information required for a complete estimate.</p>
          <ul className="issue-list">
            {missingNodes.map(([id, f]) => (
              <li key={id}>
                <button className={`issue${focused === `m-${id}` ? ' on' : ''}`} onClick={() => onFocus([id], `m-${id}`)}>
                  <span>
                    <strong>{label(id)}</strong>: {f.join(', ')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {a.findings.length > 0 && (
        <section className="a-sec">
          <h3>Potential findings</h3>
          <ul className="finding-list">
            {a.findings.map((f) => (
              <li key={f.id}>
                <button className={`finding ${f.level}${focused === f.id ? ' on' : ''}`} onClick={() => onFocus(f.nodeIds, f.id)} aria-pressed={focused === f.id}>
                  <strong>{f.title}</strong>
                  <span>{f.what}</span>
                  {focused === f.id && (
                    <span className="finding-more">
                      <span>
                        <em>Based on:</em> {f.inputs}
                      </span>
                      <span>
                        <em>Why it may matter:</em> {f.why}
                      </span>
                      <span>
                        <em>Worth investigating:</em> {f.investigate}
                      </span>
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="panel-links">
        <button className="btn sm" onClick={() => nav('analysis', p.id)}>
          Open full analysis <I.arrowRight size={15} />
        </button>
        <button className="btn ghost sm" onClick={() => nav('compare', p.id)}>
          Compare with a proposed process
        </button>
      </div>
      <div className="soft-cta">
        <strong>Interested in automating this process?</strong>
        <span>Vision71 Technologies can help you investigate custom software, integration and automation options.</span>
        <button className="link-btn" onClick={() => nav('enquiry', p.id)}>
          Talk to Vision71
        </button>
      </div>
    </div>
  );
}
