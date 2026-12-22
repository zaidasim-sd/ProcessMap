import { useEffect, useMemo, useState } from 'react';
import { EVENT_CATALOGUE, onEvents, sessionEvents, track, type AnalyticsEvent } from '../analytics';
import { getUsage } from '../ai/client';
import { AppLayout } from '../components/Site';
import { saveFile, SelectField, toast } from '../components/ui';
import { fmtNum } from '../engine/units';
import { useStore } from '../store';

type Usage = { freeUsed: number; freeLimit: number; estimatedCostUsd: number; estimatedMonthCostUsd: number; aiEnabled: boolean };
const labels: Record<string, string> = {
  linkedin: 'LinkedIn', search: 'Search', direct: 'Direct', referral: 'Social referral', other: 'Other',
  desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet',
  paste_notes: 'Paste notes', describe_process: 'One sentence', choose_template: 'Choose a template',
  open_demo: 'Open demo', open_templates: 'Templates', free_access: 'Free access', read_about: 'About', start_process: 'Create a process',
  purchase: 'Purchase approval', sales: 'Sales fulfilment', invoice: 'Invoice approval', receiving: 'Warehouse receiving', onboarding: 'Employee onboarding', enquiry: 'Customer enquiry',
};
const count = (events: AnalyticsEvent[], name: string) => events.filter((event) => event.name === name).length;
const group = (events: AnalyticsEvent[], prop: string) => {
  const result = new Map<string, number>();
  for (const event of events) {
    const value = event.props[prop];
    if (value) result.set(value, (result.get(value) || 0) + 1);
  }
  return [...result.entries()].sort((a, b) => b[1] - a[1]);
};

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="kpi-s"><small>{label}</small><b className="num">{value}</b></div>;
}

function Breakdown({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  return <section className="card"><h2>{title}</h2>{rows.length ? <ul className="analytics-breakdown">{rows.map(([key, value]) => <li key={key}><span>{labels[key] || key}</span><strong className="num">{fmtNum(value)}</strong></li>)}</ul> : <p className="muted small">{empty}</p>}</section>;
}

export function InternalView() {
  const consent = useStore((state) => state.prefs.analyticsConsent === true);
  const [events, setEvents] = useState(sessionEvents());
  const [usage, setUsage] = useState<Usage | null>(null);
  const [usageError, setUsageError] = useState('');
  const [period, setPeriod] = useState('30');
  const usd = (value: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 }).format(value);
  useEffect(() => onEvents(() => { setEvents(sessionEvents()); }), []);
  useEffect(() => {
    if (!consent) return;
    getUsage().then(setUsage).catch((error: unknown) => setUsageError(error instanceof Error ? error.message : 'Usage data is unavailable.'));
  }, [consent]);

  const filteredEvents = useMemo(() => {
    const cutoff = Date.now() - Number(period) * 24 * 60 * 60 * 1000;
    return events.filter((event) => event.at >= cutoff);
  }, [events, period]);
  const summary = useMemo(() => {
    const landings = filteredEvents.filter((event) => event.name === 'landing_viewed');
    const sessionIds = new Set(landings.map((event) => event.session));
    const starters = new Set(filteredEvents.filter((event) => event.name === 'process_creation_started').map((event) => event.session));
    const drafts = new Set(filteredEvents.filter((event) => event.name === 'process_draft_created').map((event) => event.session));
    return {
      sessions: sessionIds.size,
      returning: new Set(landings.filter((event) => event.props.visitor_type === 'returning').map((event) => event.session)).size,
      started: starters.size,
      completed: drafts.size,
      noDraft: [...starters].filter((id) => !drafts.has(id)).length,
    };
  }, [filteredEvents]);
  const exportRows = async () => {
    const header = ['time', 'event', 'session', 'device', 'source', 'campaign', 'action', 'template', 'workflow', 'request kind'];
    const rows = filteredEvents.map((event) => [new Date(event.at).toISOString(), event.name, event.session, event.props.device || '', event.props.source || '', event.props.campaign || '', event.props.action_key || '', event.props.template_id || '', event.props.workflow || '', event.props.request_kind || '']);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n');
    if (await saveFile('processmap-local-analytics.csv', csv)) {
      track('export_completed', { export_format: 'csv' });
      toast('Local analytics exported');
    }
  };

  return (
    <AppLayout view="preferences" title="Product analytics">
      <div className="notice amber">
        <strong>Local prototype view.</strong>
        <span>These counts come only from this browser after analytics consent. They are not company wide traffic figures. No process text is collected or sent.</span>
      </div>
      {!consent ? <section className="card"><h2>Analytics are off</h2><p className="muted">Allow optional usage statistics in the banner or Settings to see content free events from this browser.</p></section> : <>
        <div className="row spread wrap"><SelectField label="Review period" value={period} options={[{value:'7',label:'Last 7 days'},{value:'30',label:'Last 30 days'},{value:'90',label:'Last 90 days'}]} onChange={setPeriod}/><button className="btn ghost sm" onClick={()=>void exportRows()}>Export local event summary</button></div>
        <section className="kpi-strip">
          <Metric label="Visits in this browser" value={fmtNum(summary.sessions)} />
          <Metric label="Returning visits" value={fmtNum(summary.returning)} />
          <Metric label="Demo opens" value={fmtNum(count(events, 'demo_opened'))} />
          <Metric label="Process drafts made" value={fmtNum(summary.completed)} />
          <Metric label="AI requests started" value={fmtNum(count(filteredEvents, 'ai_request_started'))} />
          <Metric label="Enquiry submissions" value={fmtNum(count(filteredEvents, 'enquiry_submitted'))} />
        </section>
        <div className="dash-grid">
          <Breakdown title="Referral source" rows={group(filteredEvents.filter((event) => event.name === 'landing_viewed'), 'source')} empty="No consented visits recorded yet." />
          <Breakdown title="Device type" rows={group(filteredEvents.filter((event) => event.name === 'landing_viewed'), 'device')} empty="No consented visits recorded yet." />
          <Breakdown title="First action clicked in each visit" rows={group(filteredEvents, 'action_key')} empty="No first actions recorded yet." />
          <Breakdown title="Templates opened" rows={group(filteredEvents.filter((event) => event.name === 'template_selected'), 'template_id')} empty="No templates selected yet." />
          <section className="card"><h2>Process start and completion</h2><p>{fmtNum(summary.started)} visits began a process. {fmtNum(summary.completed)} visits created a draft. {fmtNum(summary.noDraft)} visits have no draft event yet.</p><p className="fine">A visit with no draft may still be in progress. The prototype cannot identify a specific unfinished process.</p></section>
          <section className="card"><h2>AI request cost for this browser</h2>{usage ? <><p>{fmtNum(usage.freeUsed)} of {fmtNum(usage.freeLimit)} free requests used.</p><p>Estimated total: {usd(usage.estimatedCostUsd)}</p><p>Estimated this month: {usd(usage.estimatedMonthCostUsd)}</p><p className="fine">Estimated from provider token usage. These figures cover this browser only, not total service spend.</p></> : <p className="muted small">{usageError || 'Checking usage…'}</p>}</section>
          <section className="card span2"><h2>What this view does not measure</h2><p className="muted">It does not collect organization wide traffic, account registrations, externally submitted enquiries, marketing impressions, or total AI spend. Accounts, a secure staff dashboard, central analytics storage, analytics provider selection, and legal review are still needed for those measures.</p></section>
          <section className="card span2"><h2>Recorded events</h2><p className="muted small">Stored in this browser for up to 90 days. You can erase them by turning analytics off in Settings.</p><div className="scroll event-log"><table className="table small"><thead><tr><th>Time</th><th>Event</th><th>Approved categories</th></tr></thead><tbody>{filteredEvents.slice(-50).reverse().map((event, index) => <tr key={`${event.at}-${index}`}><td className="num">{new Date(event.at).toLocaleString()}</td><td>{event.name}</td><td className="muted">{Object.entries(event.props).map(([key, value]) => `${key}=${labels[value] || value}`).join(', ')}</td></tr>)}</tbody></table></div></section>
          <section className="card span2"><h2>Tracked event names</h2><div className="event-cats">{Object.entries(EVENT_CATALOGUE).map(([category, names]) => <div key={category}><h3 className="sub">{category[0].toUpperCase() + category.slice(1)}</h3><ul className="mono-list">{names.map((name) => <li key={name}>{name}</li>)}</ul></div>)}</div></section>
        </div>
      </>}
    </AppLayout>
  );
}
