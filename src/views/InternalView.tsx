import { useEffect, useMemo, useState } from 'react';
import { EVENT_CATALOGUE, onEvents, sessionEvents } from '../analytics';
import { AppLayout } from '../components/Site';
import { BarRow, SelectField } from '../components/ui';
import { fmtNum, fmtPct } from '../engine/units';

/* Fictional, deterministic synthetic data for the prototype. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const SOURCES = ['LinkedIn', 'Direct', 'Search', 'Referral'];
const CAMPAIGNS: Record<string, string[]> = { LinkedIn: ['launch-post', 'case-study', 'none'], Direct: ['none'], Search: ['none'], Referral: ['none'] };
const COUNTRIES: [string, number][] = [
  ['Pakistan', 0.32],
  ['United Arab Emirates', 0.16],
  ['Saudi Arabia', 0.11],
  ['United Kingdom', 0.12],
  ['United States', 0.12],
  ['Germany', 0.05],
  ['Other', 0.12],
];
const DEVICES: [string, number][] = [
  ['mobile', 0.58],
  ['desktop', 0.37],
  ['tablet', 0.05],
];
interface Row {
  day: number;
  source: string;
  campaign: string;
  country: string;
  device: string;
  visitors: number;
  sessions: number;
  views: number;
  demo: number;
  engaged: number;
  registered: number;
  saved: number;
  returning: number;
  enquiries: number;
  trials: number;
}

function generate(): Row[] {
  const r = rng(71);
  const rows: Row[] = [];
  for (let day = 0; day < 90; day++) {
    const weekday = day % 7 < 5 ? 1 : 0.55;
    for (const source of SOURCES) {
      for (const campaign of CAMPAIGNS[source]) {
        let base = source === 'LinkedIn' ? 26 : source === 'Direct' ? 12 : source === 'Search' ? 7 : 4;
        if (campaign === 'launch-post') base = day >= 60 && day < 67 ? 70 - (day - 60) * 8 : 2;
        if (campaign === 'case-study') base = day >= 80 ? 30 - (day - 80) * 2 : 1;
        if (campaign === 'none' && source === 'LinkedIn') base = 8 + day * 0.08;
        for (const [country, cw] of COUNTRIES)
          for (const [device, dw] of DEVICES) {
            const v = Math.round(base * weekday * cw * dw * (0.6 + r() * 0.8));
            if (!v) continue;
            const demo = Math.round(v * (0.34 + r() * 0.1) * (device === 'desktop' ? 1.3 : 0.85));
            const engaged = Math.round(demo * (0.42 + r() * 0.1));
            rows.push({
              day,
              source,
              campaign,
              country,
              device,
              visitors: v,
              sessions: Math.round(v * 1.25),
              views: Math.round(v * 3.4),
              demo,
              engaged,
              registered: r() < engaged * 0.06 ? 1 : 0,
              saved: r() < engaged * 0.09 ? 1 : 0,
              returning: Math.round(v * 0.18 * r()),
              enquiries: r() < engaged * 0.012 ? 1 : 0,
              trials: r() < engaged * 0.008 ? 1 : 0,
            });
          }
      }
    }
  }
  return rows;
}

const DEFINITIONS: [string, string][] = [
  ['Page views', 'Every load of a page. One visitor can create many.'],
  ['Sessions', 'A period of continuous activity. A new session starts after 30 minutes of inactivity.'],
  ['Unique visitors', 'Distinct anonymous browsers in the period, counted only where legally permissible and with consent. Never a fingerprint.'],
  ['Demo activations', 'Sessions in which the demonstration editor was opened.'],
  ['Meaningfully engaged visitors', 'Visitors who completed at least three product actions, for example editing a step, opening the analysis and comparing processes.'],
  ['Returning visitors', 'Visitors seen in an earlier session within the period.'],
  ['Commercial enquiries', 'Submitted enquiry forms, excluding feedback.'],
];

export function InternalView() {
  const all = useMemo(generate, []);
  const [range, setRange] = useState('30');
  const [source, setSource] = useState('All');
  const [country, setCountry] = useState('All');
  const [device, setDevice] = useState('All');
  const [campaign, setCampaign] = useState('All');
  const [events, setEvents] = useState(sessionEvents());
  useEffect(() => onEvents(() => setEvents(sessionEvents())) as () => void, []);

  const days = Number(range);
  const rows = all.filter((r) => r.day >= 90 - days && (source === 'All' || r.source === source) && (country === 'All' || r.country === country) && (device === 'All' || r.device === device) && (campaign === 'All' || r.campaign === campaign));
  const sum = (k: keyof Row) => rows.reduce((s, r) => s + (r[k] as number), 0);
  const tot = { visitors: sum('visitors'), sessions: sum('sessions'), views: sum('views'), demo: sum('demo'), engaged: sum('engaged'), registered: sum('registered'), saved: sum('saved'), returning: sum('returning'), enquiries: sum('enquiries'), trials: sum('trials') };
  const byCountry = COUNTRIES.map(([c]) => [c, rows.filter((r) => r.country === c).reduce((s, r) => s + r.visitors, 0)] as [string, number]).sort((a, b) => b[1] - a[1]);
  const maxC = Math.max(1, ...byCountry.map((x) => x[1]));
  const weeks: { label: string; v: number; d: number }[] = [];
  for (let w = 0; w < Math.ceil(days / 7); w++) {
    const start = 90 - days + w * 7;
    const wr = rows.filter((r) => r.day >= start && r.day < start + 7);
    weeks.push({ label: `W${w + 1}`, v: wr.reduce((s, r) => s + r.visitors, 0), d: wr.reduce((s, r) => s + r.demo, 0) });
  }
  const maxW = Math.max(1, ...weeks.map((w) => w.v));
  const tplShare: [string, number][] = [
    ['Purchase approval', 0.38],
    ['Sales order fulfilment', 0.17],
    ['Invoice approval', 0.15],
    ['Customer enquiry to quotation', 0.12],
    ['Warehouse receiving', 0.1],
    ['Employee onboarding', 0.08],
  ];
  const featShare: [string, number][] = [
    ['Node added', 0.92],
    ['Analysis opened', 0.71],
    ['Connection created', 0.66],
    ['Comparison opened', 0.38],
    ['ROI calculator opened', 0.24],
    ['Report previewed', 0.19],
    ['Export completed', 0.09],
  ];
  const funnel: [string, number][] = [
    ['Visitors', tot.visitors],
    ['Demo activations', tot.demo],
    ['Meaningfully engaged', tot.engaged],
    ['Registered users', tot.registered],
    ['Commercial enquiries', tot.enquiries],
  ];

  return (
    <AppLayout view="preferences" title="Product analytics">
      <div className="notice amber">
        <strong>Internal · Vision71 management only.</strong>
        <span>
          Every figure on this page is fictional prototype data. In production this view requires authenticated Vision71 staff; frontend access here is a demonstration, not security.
        </span>
      </div>
      <div className="filters">
        <SelectField label="Date range" value={range} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }]} onChange={setRange} />
        <SelectField label="Referral source" value={source} options={['All', ...SOURCES].map((x) => ({ value: x, label: x }))} onChange={setSource} />
        <SelectField label="Campaign (UTM)" value={campaign} options={['All', 'launch-post', 'case-study', 'none'].map((x) => ({ value: x, label: x === 'none' ? 'No campaign' : x }))} onChange={setCampaign} />
        <SelectField label="Country" value={country} options={['All', ...COUNTRIES.map((c) => c[0])].map((x) => ({ value: x, label: x }))} onChange={setCountry} />
        <SelectField label="Device" value={device} options={['All', 'desktop', 'mobile', 'tablet'].map((x) => ({ value: x, label: x === 'All' ? 'All' : x[0].toUpperCase() + x.slice(1) }))} onChange={setDevice} />
      </div>
      <section className="kpi-strip">
        {(
          [
            ['Total visitors', tot.visitors],
            ['Demo activations', tot.demo],
            ['Meaningfully engaged', tot.engaged],
            ['Registered users', tot.registered],
            ['Saved processes', tot.saved],
            ['Returning visitors', tot.returning],
            ['Commercial enquiries', tot.enquiries],
            ['Trial requests', tot.trials],
          ] as [string, number][]
        ).map(([l, v]) => (
          <div key={l} className="kpi-s">
            <small>{l}</small>
            <b className="num">{fmtNum(v)}</b>
          </div>
        ))}
      </section>
      <p className="fine">
        {fmtNum(tot.views)} page views across {fmtNum(tot.sessions)} sessions. LinkedIn impressions cannot be measured from website analytics; they require LinkedIn’s own reporting or manual entry.
      </p>
      <div className="dash-grid">
        <section className="card">
          <h2>Acquisition funnel</h2>
          <div className="bars">
            {funnel.map(([l, v], i) => (
              <BarRow key={l} label={l} value={v} max={funnel[0][1] || 1} display={`${fmtNum(v)}${i > 0 && funnel[i - 1][1] ? ` · ${fmtPct((v / funnel[i - 1][1]) * 100)}` : ''}`} tone={i === 0 ? 'grey' : 'green'} />
            ))}
          </div>
          <p className="fine">Percentages are conversion from the previous stage.</p>
        </section>
        <section className="card">
          <h2>Engagement trend</h2>
          <div className="wk-chart" role="img" aria-label="Weekly visitors and demo activations">
            {weeks.map((w) => (
              <div key={w.label} className="wk">
                <span className="wk-bars">
                  <span className="wk-v" style={{ height: `${(w.v / maxW) * 100}%` }} title={`${w.v} visitors`} />
                  <span className="wk-d" style={{ height: `${(w.d / maxW) * 100}%` }} title={`${w.d} demo activations`} />
                </span>
                <small>{w.label}</small>
              </div>
            ))}
          </div>
          <div className="legend">
            <span>
              <i className="sw grey" /> Visitors
            </span>
            <span>
              <i className="sw active" /> Demo activations
            </span>
          </div>
        </section>
        <section className="card">
          <h2>Geographic distribution</h2>
          <div className="bars">
            {byCountry.map(([c, v]) => (
              <BarRow key={c} label={c} value={v} max={maxC} display={fmtNum(v)} tone="blue" />
            ))}
          </div>
          <p className="fine">Country level only, derived from approximate network location. No precise location is collected.</p>
        </section>
        <section className="card">
          <h2>Most popular templates</h2>
          <div className="bars">
            {tplShare.map(([l, s]) => (
              <BarRow key={l} label={l} value={s} max={tplShare[0][1]} display={fmtNum(Math.round(tot.demo * s * 0.6))} />
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Most frequently used features</h2>
          <div className="bars">
            {featShare.map(([l, s]) => (
              <BarRow key={l} label={l} value={s} max={1} display={`${fmtPct(s * 100)} of demo sessions`} />
            ))}
          </div>
        </section>
        <section className="card">
          <h2>Metric definitions</h2>
          <dl className="defs">
            {DEFINITIONS.map(([t, d]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="card span2">
          <h2>Event architecture</h2>
          <p className="muted">A reusable event layer with a fixed catalogue and a property allow-list. Process names, step text, financial assumptions and customer information can never be attached to an event.</p>
          <div className="event-cats">
            {Object.entries(EVENT_CATALOGUE).map(([k, list]) => (
              <div key={k}>
                <h3 className="sub">{k[0].toUpperCase() + k.slice(1)}</h3>
                <ul className="mono-list">
                  {list.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <h3 className="sub">Events recorded in this browser tab ({events.length})</h3>
          <p className="muted small">Real events from your own use of this prototype. Kept in memory only and never transmitted.</p>
          <div className="scroll event-log">
            <table className="table small">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Event</th>
                  <th>Properties</th>
                </tr>
              </thead>
              <tbody>
                {events
                  .slice(-25)
                  .reverse()
                  .map((e, i) => (
                    <tr key={i}>
                      <td className="num">{new Date(e.at).toLocaleTimeString('en-GB')}</td>
                      <td>{e.name}</td>
                      <td className="muted">{Object.entries(e.props).map(([k, v]) => `${k}=${v}`).join(', ')}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppLayout>
  );
}
