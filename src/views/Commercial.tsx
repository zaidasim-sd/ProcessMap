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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summary = useMemo(() => (share && procs[pid] ? sharedSummary(procs[pid]) : null), [share, pid, procs]);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));

  if (sent)
    return (
      <InfoPage title="Thank you">
        <div className="notice">
          <I.info size={16} />
          <span>
            <strong>Simulated submission.</strong> This prototype is not connected to any service, so nothing was sent to Vision71. In production, your enquiry would reach the Vision71 team{share ? ' together with the process summary you chose to share' : ''}.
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
        onSubmit={(e) => {
          e.preventDefault();
          const er: Record<string, string> = {};
          if (!f.name.trim()) er.name = 'Enter your name.';
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) er.email = 'Enter a valid business email address.';
          if (!f.org.trim()) er.org = 'Enter your organisation.';
          if (!f.country.trim()) er.country = 'Enter your country.';
          setErrors(er);
          if (Object.keys(er).length) return;
          track(f.need === 'Professional early access' ? 'trial_requested' : f.need === 'Institutional demonstration' ? 'institutional_demo_requested' : f.need === 'Additional ProcessMap functionality' ? 'customization_requested' : 'enquiry_submitted');
          setSent(true);
          toast('Simulated submission: nothing was sent');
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
        <div className="row gap12 wrap">
          <button className="btn primary" type="submit">
            Send enquiry
          </button>
          <span className="muted small">Prototype: submissions are simulated and not transmitted.</span>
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
      <p className="lede">Draft privacy notice for legal review before public launch.</p>
      <h2>Browser data</h2>
      <ul>
        <li>Processes are stored in this browser’s local storage. Clear or reset this browser data to remove local process copies.</li>
        <li>When you submit notes or ask for process suggestions, the relevant text and process model are sent through the ProcessMap server to Google Gemini. The current local test uses the free tier.</li>
        <li>ProcessMap does not retain submitted notes or generated output on its server. The current local test uses Google's free tier, where prompts and replies may be used to improve Google products. Do not submit confidential or personal information.</li>
      </ul>
      <h2>Consent and request records</h2>
      <ul>
        <li>AI submission requires a recorded confirmation that you are at least 18, have permission to share the material, and may send it to an AI provider.</li>
        <li>ProcessMap records input and output token totals, estimated cost, request time, anonymous browser token and terms version. These usage records are deleted after 90 days. Confidentiality acceptance records are deleted after 365 days or earlier if you revoke consent.</li>
        <li>A hashed network address is held in server memory for daily abuse limits and is not written to the request log.</li>
      </ul>
      <h2>Usage events</h2>
      <ul>
        <li>Optional analytics are recorded only after you allow them. Event records stay in this browser for up to 90 days and are not sent to a server.</li>
        <li>Events contain only fixed event names, a random browser session identifier, and short approved categories such as device type, referral source, template, or workflow. The referrer is reduced to a category and the full address is not stored. Events never contain process names, step descriptions, financial assumptions or customer information.</li>
        <li>No precise location, postcode or device fingerprint is collected. Turning analytics off in Settings deletes the stored event records and browser return marker.</li>
      </ul>
      <p>Do not submit confidential, regulated or personal information unless your organisation has approved that disclosure. This draft notice requires legal and security review.</p>
    </InfoPage>
  );
}

export function TermsView() {
  return (
    <InfoPage title="Terms">
      <p className="lede">Draft terms of use for legal review before public launch.</p>
      <ul>
        <li>ProcessMap is provided as a demonstration for evaluation, without warranty of any kind.</li>
        <li>All calculations are illustrative estimates derived from the assumptions you enter. They are not financial, legal or professional advice and are not guaranteed outcomes.</li>
        <li>Template data and demonstration figures are fictional and are not industry benchmarks.</li>
        <li>ProcessMap is proprietary software of Vision71 Technologies. It is not open source.</li>
        <li>AI features are available only to users aged 18 or older. You must have the right to submit the information and must not submit content you are not authorised to share with Google Gemini.</li>
        <li>AI drafts and suggestions can be inaccurate or incomplete. Review each change before accepting it. Generated maps, calculations and reports are not professional advice.</li>
        <li>AI requests are subject to a five request free allowance, daily visitor and network limits, and an overall monthly budget. AI may be paused when a limit is reached. Paid access beyond the free allowance is not available in this prototype.</li>
      </ul>
      <p className="muted">These draft terms require legal and security review.</p>
    </InfoPage>
  );
}

export function ContactView() {
  return (
    <InfoPage title="Contact">
      <p className="lede">To discuss process improvement, custom software or ProcessMap itself, send an enquiry to Vision71 Technologies.</p>
      <div className="row gap8 wrap">
        <button className="btn primary" onClick={() => nav('enquiry')}>
          Send an enquiry
        </button>
        <button className="btn" onClick={() => nav('feedback')}>
          Share product feedback
        </button>
      </div>
      <p className="muted small">Direct contact details will be added before public launch.</p>
    </InfoPage>
  );
}
