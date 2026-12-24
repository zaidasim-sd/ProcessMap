import { useEffect, useMemo, useState } from 'react';
import { track } from '../analytics';
import { Diagram } from '../components/Diagram';
import { I } from '../components/Icons';
import { metric } from '../components/Metrics';
import { Footer, PublicHeader } from '../components/Site';
import { purchaseCurrent, purchaseProposed, TEMPLATES } from '../data/templates';
import { NODE_TYPE_LABEL } from '../engine/types';
import { fmtDuration, fmtMoney, toMinutes } from '../engine/units';
import { nav } from '../router';
import { analyse } from '../useAnalysis';

export function Landing() {
  useEffect(() => track('landing_viewed'), []);
  const [variant, setVariant] = useState<'current' | 'proposed'>('current');
  const proc = useMemo(() => (variant === 'current' ? purchaseCurrent() : purchaseProposed()), [variant]);
  const a = useMemo(() => analyse(proc), [proc]);
  const [sel, setSel] = useState<string | null>('n3');
  const node = proc.nodes.find((n) => n.id === sel);
  const c = node ? a.r.contributions.get(node.id) : undefined;
  const hpd = proc.settings.workingHoursPerDay;
  const flagged = useMemo(() => new Set(a.findings.find((f) => f.id === 'waiting')?.nodeIds ?? []), [a]);
  const opts = useMemo(() => ({ highlight: flagged, selected: sel, showMeta: true, compact: 6, padding: 20 }), [flagged, sel]);
  const tpl = TEMPLATES.filter((t) => t.build).slice(0, 3);
  const tplProcs = useMemo(() => tpl.map((t) => t.build!()), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="public">
      <PublicHeader />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-headline"><h1><span className="hero-title-line">Understand your business.</span><span className="hero-title-line"><em>One process at a time.</em></span></h1></div>
            <div>
              <p className="lede">Map workflows. Find bottlenecks. Compare improvements.</p>
              <div className="row gap12 wrap">
                <button
                  className="btn primary lg"
                  onClick={() => {
                    track('demo_opened');
                    nav('map', 'demo-current');
                  }}
                >
                  Explore live demo <I.arrowRight size={17} />
                </button>
                <button className="btn lg" onClick={() => nav('start')}>
                  Create a process
                </button>
              </div>
              <p className="muted small">No registration. Everything runs in your browser.</p>
            </div>
          </div>

          <div className="product-showcase"><div className="product-frame" aria-label="Interactive example: purchase request to purchase order">
            <div className="pf-bar">
              <span className="pf-title">Purchase Request to Purchase Order</span>
              <div className="seg sm" role="group" aria-label="Version">
                <button className={variant === 'current' ? 'on' : ''} aria-pressed={variant === 'current'} onClick={() => { setVariant('current'); setSel('n3'); }}>
                  Current
                </button>
                <button className={variant === 'proposed' ? 'on' : ''} aria-pressed={variant === 'proposed'} onClick={() => { setVariant('proposed'); setSel('p4'); }}>
                  Proposed
                </button>
              </div>
            </div>
            <div className="pf-body">
              <Diagram process={proc} className="pf-diagram" opts={opts} onNodeClick={setSel} label="Example process diagram. Select a step to see its assumptions." />
              <aside className="pf-side" aria-live="polite">
                <div className="pf-metrics">
                  <div>
                    <small>Cycle time</small>
                    <b className="num">{metric(a, proc, 'cycle').text}</b>
                  </div>
                  <div>
                    <small>Waiting</small>
                    <b className="num">{metric(a, proc, 'waitShare').text}</b>
                  </div>
                  <div>
                    <small>Monthly cost</small>
                    <b className="num">{metric(a, proc, 'mcost').text}</b>
                  </div>
                </div>
                {node && !['start', 'end'].includes(node.type) ? (
                  <div className="pf-step">
                    <small>{NODE_TYPE_LABEL[node.type]}</small>
                    <strong>{node.label}</strong>
                    <dl>
                      <dt>Active work</dt>
                      <dd className="num">{fmtDuration(toMinutes(node.active, hpd), hpd)}</dd>
                      <dt>Waiting</dt>
                      <dd className="num">{fmtDuration(toMinutes(node.waiting, hpd), hpd)}</dd>
                      <dt>Cost per request</dt>
                      <dd className="num">{c ? fmtMoney((c.own.labourCost + c.own.otherCost) * (c.weight ?? 1), proc.settings) : '—'}</dd>
                    </dl>
                    {flagged.has(node.id) && <p className="pf-flag">Largest share of waiting time in this process.</p>}
                  </div>
                ) : (
                  <p className="muted small">Select a step in the diagram to see its assumptions.</p>
                )}
                <p className="fine">Fictional company and demonstration assumptions.</p>
              </aside>
            </div>
          </div></div>
        </section>

        <section className="values">
          {[
            ['Visualize', 'Turn complicated operational processes into clear visual workflows.'],
            ['Understand', 'See where time, money and effort are being consumed.'],
            ['Improve', 'Compare alternatives and discover opportunities for operational improvement.'],
          ].map(([h, t]) => (
            <div key={h} className="value-card">
              <span className="value-index">0{['Visualize', 'Understand', 'Improve'].indexOf(h) + 1}</span>
              <h2>{h}</h2>
              <p>{t}</p>
            </div>
          ))}
        </section>

        <section className="tpl-preview">
          <div className="row spread wrap">
            <h2>Start from a business template</h2>
            <button className="link-btn" onClick={() => nav('templates')}>
              See all templates <I.arrowRight size={15} />
            </button>
          </div>
          <div className="tpl-row">
            {tpl.map((t, i) => (
              <button key={t.id} className="tpl-mini" onClick={() => nav('templates')}>
                <Diagram process={tplProcs[i]} className="thumb" opts={{ showMeta: false, compact: 4 }} />
                <strong>{t.name}</strong>
                <span className="muted small">{t.category}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="free-model">
          <div className="free-model-copy">

            <h2>Free to explore</h2>
            <p>
              Explore and compare processes for free, without an account. Your work stays in your browser and is never published.
            </p>
            <button className="btn free-model-link" onClick={() => nav('plans')}>
              How free access works <I.arrowRight size={15} />
            </button>
          </div>
          <div className="free-model-facts" aria-label="Public demonstration details">
            <div><span className="free-fact-icon"><I.diagram size={18} /></span><span><strong>Explore the workflow</strong><small>Map, analyse and compare processes.</small></span></div>
            <div><span className="free-fact-icon"><I.lock size={18} /></span><span><strong>No account required</strong><small>Your work stays in this browser.</small></span></div>
            <div><span className="free-fact-icon"><I.check size={18} /></span><span><strong>Never published</strong><small>Demonstration work stays private.</small></span></div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
