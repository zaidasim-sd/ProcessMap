import { useMemo, useState } from 'react';
import { track } from '../analytics';
import { I } from '../components/Icons';
import { InfoPage } from '../components/Site';
import { SelectField, TextField, toast } from '../components/ui';
import type { Process } from '../engine/types';
import { fmtMoney } from '../engine/units';
import { nav } from '../router';
import { useStore } from '../store';
import { analyse } from '../useAnalysis';

const PLANS: { name: string; tag: string; desc: string; items: string[]; cta: string; act: () => void; note?: string }[] = [
  {
    name: 'Public Demo',
    tag: 'Available now',
    desc: 'Explore everything, no registration.',
    items: ['Interactive demonstration processes', 'Full visual editor', 'Operational analysis', 'Scenario comparison', 'Report preview', 'Temporary state in your browser'],
    cta: 'Explore live demo',
    act: () => nav('map', 'demo-current'),
  },
  {
    name: 'Free Account',
    tag: 'Planned',
    desc: 'Keep your work and come back to it.',
    items: ['Up to three saved processes', 'Basic process templates', 'Visual process editing', 'Time and cost analysis', 'Basic scenario comparison', 'Basic exports', 'Personal workspace'],
    cta: 'Registration not yet open',
    act: () => {},
    note: 'disabled',
  },
  {
    name: 'Professional',
    tag: 'Future',
    desc: 'For consultants and process owners.',
    items: ['More saved processes', 'Advanced financial modelling', 'Multiple scenarios', 'Advanced exports', 'Version history', 'Private sharing', 'Custom templates and report branding'],
    cta: 'Request early access',
    act: () => nav('enquiry'),
  },
  {
    name: 'Business',
    tag: 'Future',
    desc: 'For teams documenting how the organisation works.',
    items: ['Workspace members and collaboration', 'Departmental access controls', 'Organisation-wide process library', 'Approval of process documentation', 'Centralised reporting', 'Advanced integrations', 'Dedicated support'],
    cta: 'Discuss your needs',
    act: () => nav('enquiry'),
  },
  {
    name: 'Enterprise',
    tag: 'Vision71 services',
    desc: 'ProcessMap and custom engineering, delivered by Vision71.',
    items: ['Independently deployed ProcessMap environments', 'Custom business process modelling', 'Operational software development', 'Workflow automation', 'ERP and API integration', 'Custom dashboards on private infrastructure'],
    cta: 'Contact Vision71',
    act: () => nav('enquiry'),
  },
];

export function PlansView() {
  return (
    <InfoPage title="Free and professional access">
      <p className="lede">ProcessMap is free to explore. Paid plans are under consideration; their contents may change and no prices have been set.</p>
      <div className="plans">
        {PLANS.map((p) => (
          <article key={p.name} className="plan">
            <span className="muted small">{p.tag}</span>
            <h2>{p.name}</h2>
            <p className="muted">{p.desc}</p>
            <ul>
              {p.items.map((i) => (
                <li key={i}>
                  <I.check size={14} /> {i}
                </li>
              ))}
            </ul>
            <p className="price muted">{p.name === 'Public Demo' ? 'Free' : 'Pricing not yet determined'}</p>
            <button className={`btn ${p.name === 'Public Demo' ? 'primary' : ''} sm`} disabled={p.note === 'disabled'} onClick={p.act}>
              {p.cta}
            </button>
          </article>
        ))}
      </div>
      <p className="fine">No payments are taken and no subscriptions exist. Core demonstration features will not be restricted.</p>
    </InfoPage>
  );
}

const NEEDS = [
  'Process consultation',
  'Custom software development',
  'Workflow automation',
  'ERP integration',
  'Operational dashboards',
  'Independent deployment of ProcessMap',
  'Additional ProcessMap functionality',
  'Professional early access',
  'Institutional demonstration',
];

function sharedSummary(p: Process) {
  const a = analyse(p);
  const e = a.r.expected;
  return {
    process: p.name,
    variant: p.variant,
    steps: p.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).map((n) => n.label),
    departments: p.departments.map((d) => d.name),
    monthlyVolume: p.settings.monthlyVolume,
    estimatedCostPerRequest: e && a.r.costComplete ? fmtMoney(e.labourCost + e.otherCost, p.settings) : null,
    systems: a.r.structure.systems,
  };
}

export function EnquiryView({ processId }: { processId?: string }) {
  const procs = useStore((s) => s.processes);
  const list = Object.values(procs);
  const [f, setF] = useState({ name: '', email: '', org: '', country: '', industry: '', need: NEEDS[0], message: '' });
  const [share, setShare] = useState(false);
  const [pid, setPid] = useState(processId && procs[processId] ? processId : list[0]?.id || '');
  const [preview, setPreview] = useState(false);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summary = useMemo(() => (share && procs[pid] ? sharedSummary(procs[pid]) : null), [share, pid, procs]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  if (sent)
    return (
      <InfoPage title="Thank you">
        <div className="notice">
          <I.check size={16} />
          <span>
            <strong>Enquiry sent.</strong> Your message has been emailed to Vision71 Technologies{share ? ' together with the process summary you chose to share' : ''}. We will reply to <strong>{f.email}</strong> shortly.
          </span>
        </div>
        <button className="btn" onClick={() => history.back()}>
          Return
        </button>
      </InfoPage>
    );

  return (
    <InfoPage title="Interested in automating this process?">
      <p className="lede">Vision71 Technologies can help organisations investigate custom software, integration and automation requirements. Tell us a little about what you need.</p>
      <form
        className="form-col"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const er: Record<string, string> = {};
          if (!f.name.trim()) er.name = 'Enter your name.';
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) er.email = 'Enter a valid business email address.';
          if (!f.org.trim()) er.org = 'Enter your organisation.';
          if (!f.country.trim()) er.country = 'Enter your country.';
          setErrors(er);
          setSubmitErr('');
          if (Object.keys(er).length) return;
          setSending(true);
          try {
            const resp = await fetch('/.netlify/functions/send-enquiry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...f, summary }),
            });
            const body = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(body.error || 'Could not send enquiry.');
            track(f.need === 'Professional early access' ? 'trial_requested' : f.need === 'Institutional demonstration' ? 'institutional_demo_requested' : f.need === 'Additional ProcessMap functionality' ? 'customization_requested' : 'enquiry_submitted');
            setSent(true);
            toast('Enquiry sent to Vision71 Technologies');
          } catch (err) {
            setSubmitErr((err as Error).message || 'Could not send enquiry. Please email sales@vision71tech.com directly.');
          } finally {
            setSending(false);
          }
        }}
      >
        <div className="grid2">
          <div>
            <TextField label="Name" value={f.name} onChange={set('name')} />
            {errors.name && <p className="hint err">{errors.name}</p>}
          </div>
          <div>
            <TextField label="Business email" value={f.email} onChange={set('email')} />
            {errors.email && <p className="hint err">{errors.email}</p>}
          </div>
          <div>
            <TextField label="Organisation" value={f.org} onChange={set('org')} />
            {errors.org && <p className="hint err">{errors.org}</p>}
          </div>
          <div>
            <TextField label="Country" value={f.country} onChange={set('country')} />
            {errors.country && <p className="hint err">{errors.country}</p>}
          </div>
          <TextField label="Industry" value={f.industry} placeholder="Optional" onChange={set('industry')} />
          <SelectField label="Nature of requirement" value={f.need} options={NEEDS.map((n) => ({ value: n, label: n }))} onChange={set('need')} />
        </div>
        <TextField label="Message (optional)" multiline value={f.message} onChange={set('message')} />

        <fieldset className="consent">
          <legend>Process information</legend>
          <label className="check">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
            <span>Share a summary of one of my process models with Vision71</span>
          </label>
          <p className="muted small">Optional. Nothing from your processes is shared unless you tick this box.</p>
          {share && (
            <>
              <SelectField label="Process to share" value={pid} options={list.map((p) => ({ value: p.id, label: `${p.name}${p.variant === 'proposed' ? ' (proposed)' : ''}` }))} onChange={setPid} />
              <button type="button" className="link-btn" aria-expanded={preview} onClick={() => setPreview(!preview)}>
                {preview ? 'Hide' : 'Preview'} exactly what would be shared
              </button>
              {preview && summary && <pre className="share-preview">{JSON.stringify(summary, null, 2)}</pre>}
            </>
          )}
        </fieldset>
        {submitErr && <p className="hint err" style={{ marginBottom: 8 }}>{submitErr}</p>}
        <div className="row gap12 wrap">
          <button className="btn primary" type="submit" disabled={sending}>
            {sending ? 'Sending…' : 'Send enquiry'}
          </button>
          <span className="muted small">Messages are sent securely to Vision71 Technologies.</span>
        </div>
      </form>
    </InfoPage>
  );
}

export function FeedbackView() {
  const [msg, setMsg] = useState('');
  const [kind, setKind] = useState('Suggestion');
  const [done, setDone] = useState(false);
  return (
    <InfoPage title="Product feedback">
      {done ? (
        <div className="notice">
          <I.info size={16} />
          <span>
            <strong>Simulated.</strong> Thank you. Feedback is not transmitted from this prototype.
          </span>
        </div>
      ) : (
        <form className="form-col" onSubmit={(e) => { e.preventDefault(); if (msg.trim()) setDone(true); }}>
          <p className="lede">What would make ProcessMap more useful to you?</p>
          <SelectField label="Type" value={kind} options={['Suggestion', 'Something is not working', 'Question'].map((x) => ({ value: x, label: x }))} onChange={setKind} />
          <TextField label="Your feedback" multiline value={msg} onChange={setMsg} />
          <p className="muted small">Please do not include confidential business information.</p>
          <button className="btn primary" type="submit" disabled={!msg.trim()}>
            Send feedback
          </button>
        </form>
      )}
    </InfoPage>
  );
}

export function AboutView() {
  return (
    <InfoPage title="About ProcessMap">
      <p className="lede">ProcessMap helps people see how their business actually operates: who does what, where time and money go, and what an improvement would change.</p>
      <p>It is a product initiative by Vision71 Technologies, a custom software engineering company specialising in business applications, operational systems, workflow automation and data visualisation.</p>
      <p>ProcessMap models processes. It does not execute them, process purchase orders, approve invoices or connect to live systems.</p>
      <p>The application is proprietary software owned by Vision71 Technologies. It is freely accessible, but it is not an open-source project.</p>
      <p className="muted">This is a prototype for evaluation. Features, names and access arrangements may change.</p>
    </InfoPage>
  );
}

export function PrivacyView() {
  return (
    <InfoPage title="Privacy">
      <p className="lede">This prototype keeps your work in your own browser.</p>
      <h2>What happens to your processes</h2>
      <ul>
        <li>Processes you create are stored in this browser’s local storage only. They are not uploaded, published or shared.</li>
        <li>Nothing from a process is sent to Vision71 unless you choose to share a summary in an enquiry and preview it first. In this prototype even that is simulated.</li>
        <li>No process content is sent to analytics or to any artificial intelligence service.</li>
      </ul>
      <h2>Usage events</h2>
      <ul>
        <li>The prototype can record anonymous usage events, such as “template selected”, in memory for this tab. They are not transmitted.</li>
        <li>Events never contain process names, step descriptions, financial assumptions or customer information.</li>
        <li>No precise location, postcode or device fingerprint is collected. You can turn event recording off in Settings.</li>
      </ul>
      <h2>Fonts and external resources</h2>
      <ul>
        <li>This site loads the Inter typeface from Google Fonts (<code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>). Your browser sends standard request information (such as your IP address) to Google when fetching these font files.</li>
        <li>No advertising trackers, cross-site cookies or third-party analytics scripts are loaded.</li>
      </ul>
      <h2>Please use fictional data</h2>
      <p>Business processes can be commercially sensitive. Do not enter confidential information into the public demonstration.</p>
      <p className="muted">A full privacy notice will be published before a production release.</p>
    </InfoPage>
  );
}

export function TermsView() {
  return (
    <InfoPage title="Terms">
      <p className="lede">Prototype terms of use.</p>
      <ul>
        <li>ProcessMap is provided as a demonstration for evaluation, without warranty of any kind.</li>
        <li>All calculations are illustrative estimates derived from the assumptions you enter. They are not financial, legal or professional advice and are not guaranteed outcomes.</li>
        <li>Template data and demonstration figures are fictional and are not industry benchmarks.</li>
        <li>ProcessMap is proprietary software of Vision71 Technologies. It is not open source.</li>
      </ul>
      <p className="muted">Full terms will be published before a production release.</p>
    </InfoPage>
  );
}

export function ContactView() {
  return (
    <InfoPage title="Contact">
      <p className="lede">To discuss process improvement, custom software or ProcessMap itself, get in touch with Vision71 Technologies.</p>
      <div className="card" style={{ marginBottom: 20 }}>
        <dl className="kv">
          <dt>Email</dt>
          <dd>
            <a className="link-btn" href="mailto:sales@vision71tech.com">
              sales@vision71tech.com
            </a>
          </dd>
          <dt>Website</dt>
          <dd>
            <a className="link-btn" href="https://vision71tech.com/" target="_blank" rel="noopener noreferrer">
              https://vision71tech.com/
            </a>
          </dd>
          <dt>Location</dt>
          <dd>Karachi, Pakistan</dd>
        </dl>
      </div>
      <div className="row gap8 wrap">
        <button className="btn primary" onClick={() => nav('enquiry')}>
          Send an enquiry
        </button>
        <button className="btn" onClick={() => nav('feedback')}>
          Share product feedback
        </button>
      </div>
    </InfoPage>
  );
}

export function NotFoundView() {
  return (
    <InfoPage title="Page not found">
      <p className="lede">The page you are looking for does not exist or may have been moved.</p>
      <div className="row gap8 wrap">
        <button className="btn primary" onClick={() => nav('home')}>
          Return to homepage
        </button>
        <button className="btn" onClick={() => nav('templates')}>
          Browse templates
        </button>
      </div>
    </InfoPage>
  );
}
