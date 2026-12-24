import { useMemo, useState } from 'react';
import { track } from '../analytics';
import { Diagram } from '../components/Diagram';
import { I } from '../components/Icons';
import { Footer, InfoPage, PublicHeader } from '../components/Site';
import { SelectField, TextField, toast } from '../components/ui';
import { purchaseCurrent } from '../data/templates';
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

function sanitizeText(v: string, maxLen = 500): string {
  return v.replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function ThankYouView() {
  return (
    <div className="public">
      <PublicHeader />
      <main style={{ flex: 1, display: 'grid', placeItems: 'center', padding: '56px 24px' }}>
        <section className="card" style={{ maxWidth: 520, width: '100%', textAlign: 'center', padding: '44px 36px' }}>
          <div
            aria-hidden="true"
            style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--green)',
              color: 'var(--accent)',
              display: 'inline-grid',
              placeItems: 'center',
              marginBottom: 18,
            }}
          >
            <I.check size={26} />
          </div>
          <h1 style={{ fontSize: 28, marginBottom: 10 }}>Thank you for reaching out</h1>
          <p className="muted" style={{ fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
            Your enquiry has been sent to Vision71 Technologies. Our team will review your message and respond to your business email shortly.
          </p>
          <div className="row gap8 wrap" style={{ justifyContent: 'center' }}>
            <button className="btn primary" onClick={() => nav('home')}>
              Return to homepage
            </button>
            <button className="btn" onClick={() => nav('templates')}>
              Browse templates
            </button>
          </div>
          <p className="fine" style={{ marginTop: 22 }}>
            Need urgent assistance? Email{' '}
            <a className="link-btn" href="mailto:sales@vision71tech.com">
              sales@vision71tech.com
            </a>
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export function EnquiryView({ processId }: { processId?: string }) {
  const procs = useStore((s) => s.processes);
  const list = Object.values(procs);
  const [f, setF] = useState({ name: '', email: '', org: '', country: '', industry: '', need: NEEDS[0], message: '' });
  const [share, setShare] = useState(false);
  const [pid, setPid] = useState(processId && procs[processId] ? processId : list[0]?.id || '');
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitErr, setSubmitErr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summary = useMemo(() => (share && procs[pid] ? sharedSummary(procs[pid]) : null), [share, pid, procs]);
  const set = (k: keyof typeof f) => (v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: '' }));
  };

  return (
    <InfoPage title="Let’s talk about your process">
      <div className="contact-layout">
      <aside className="contact-aside">
        <a className="vision71-logo-link contact-vision71-link" href="https://vision71tech.com/" target="_blank" rel="noopener noreferrer" aria-label="Visit Vision71 Technologies website"><img className="contact-vision71-logo" src="/vision71-logo-white.png" alt="Vision71 Technologies" /></a>
        <h2>Make your next workflow clearer.</h2>
        <p>Tell us what you’re working on. We can discuss process improvement, custom software, integration and automation.</p>
        <div className="contact-details">
          <div><span className="contact-label">Email</span><a href="mailto:sales@vision71tech.com">sales@vision71tech.com</a></div>
          <div><span className="contact-label">Location</span><span>Karachi, Pakistan</span></div>
          <div><span className="contact-label">Web</span><a href="https://vision71tech.com/" target="_blank" rel="noopener noreferrer">vision71tech.com <I.arrowRight size={14} /></a></div>
        </div>
        <p className="contact-note">Your process details stay in your browser unless you choose to include a summary with this enquiry.</p>
      </aside>
      <section className="enquiry-panel">
      <div className="enquiry-heading"><span className="eyebrow">GET IN TOUCH</span><h2>Send an enquiry</h2><p>Share a few details and the right conversation can start.</p></div>
      <form
        className="form-col"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          const clean = {
            name: sanitizeText(f.name, 120),
            email: sanitizeText(f.email, 160),
            org: sanitizeText(f.org, 160),
            country: sanitizeText(f.country, 100),
            industry: sanitizeText(f.industry, 100),
            need: sanitizeText(f.need, 120),
            message: sanitizeText(f.message, 2000),
          };
          const er: Record<string, string> = {};
          if (!clean.name) er.name = 'Please enter your name.';
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean.email)) er.email = 'Please enter a valid business email address.';
          if (!clean.org) er.org = 'Please enter your organisation.';
          if (!clean.country) er.country = 'Please enter your country.';
          setErrors(er);
          setSubmitErr('');
          if (Object.keys(er).length) return;
          setSending(true);
          try {
            const resp = await fetch('/.netlify/functions/send-enquiry', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'ProcessMap' },
              body: JSON.stringify({ ...clean, summary }),
            });
            if (!resp.ok) throw new Error('send-failed');
            track(clean.need === 'Professional early access' ? 'trial_requested' : clean.need === 'Institutional demonstration' ? 'institutional_demo_requested' : clean.need === 'Additional ProcessMap functionality' ? 'customization_requested' : 'enquiry_submitted');
            toast('Enquiry sent successfully');
            nav('thank-you');
          } catch {
            setSubmitErr('We could not send your enquiry right now. Please try again in a moment or email sales@vision71tech.com directly.');
          } finally {
            setSending(false);
          }
        }}
      >
        <div className="grid2">
          <div>
            <TextField label="Name *" value={f.name} onChange={set('name')} />
            {errors.name && <p className="hint err" role="alert">{errors.name}</p>}
          </div>
          <div>
            <TextField label="Business email *" value={f.email} onChange={set('email')} />
            {errors.email && <p className="hint err" role="alert">{errors.email}</p>}
          </div>
          <div>
            <TextField label="Organisation *" value={f.org} onChange={set('org')} />
            {errors.org && <p className="hint err" role="alert">{errors.org}</p>}
          </div>
          <div>
            <TextField label="Country *" value={f.country} onChange={set('country')} />
            {errors.country && <p className="hint err" role="alert">{errors.country}</p>}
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
        <div className="enquiry-submit">
          <button className="btn primary" type="submit" disabled={sending}>
            {sending ? 'Sending…' : <>Send enquiry <I.arrowRight size={16} /></>}
          </button>
          <span className="muted small">Messages are sent securely to Vision71 Technologies.</span>
        </div>
      </form>
      </section>
      </div>
    </InfoPage>
  );
}

export function AboutView() {
  const example = useMemo(() => purchaseCurrent(), []);
  return (
    <InfoPage title="About ProcessMap" className="about-info">
      <div className="about-layout">
        <div className="about-copy">
          <p className="lede">ProcessMap helps people see how their business actually operates: who does what, where time and money go, and what an improvement would change.</p>
          <div className="about-detail-list">
            <section className="about-detail">
              <span className="about-detail-icon"><I.diagram size={17} /></span>
              <div><h2>By Vision71 Technologies</h2><p>It is a product initiative by Vision71 Technologies, a custom software engineering company specialising in business applications, operational systems, workflow automation and data visualisation.</p></div>
            </section>
            <section className="about-detail">
              <span className="about-detail-icon"><I.step size={17} /></span>
              <div><h2>Models processes</h2><p>ProcessMap models processes. It does not execute them, process purchase orders, approve invoices or connect to live systems.</p></div>
            </section>
            <section className="about-detail">
              <span className="about-detail-icon"><I.lock size={17} /></span>
              <div><h2>Proprietary software</h2><p>The application is proprietary software owned by Vision71 Technologies. It is freely accessible, but it is not an open-source project.</p></div>
            </section>
          </div>
          <p className="about-prototype-note"><I.info size={15} /> This is a prototype for evaluation. Features, names and access arrangements may change.</p>
        </div>
        <aside className="about-visual-card" aria-label="ProcessMap diagram example">
          <div className="about-visual-heading"><span><I.diagram size={16} /> A process in view</span><span className="about-demo-tag">Demonstration</span></div>
          <Diagram process={example} className="about-diagram" opts={{ showMeta: false, compact: 5 }} label="Fictional purchase process diagram preview" />
          <div className="about-visual-caption"><strong>Purchase Request to Purchase Order</strong><span>Fictional example process</span></div>
        </aside>
      </div>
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
        <li>This site loads the Montserrat typeface from Google Fonts (<code>fonts.googleapis.com</code> and <code>fonts.gstatic.com</code>). Your browser sends standard request information (such as your IP address) to Google when fetching these font files.</li>
        <li>The Contact page embeds an OpenStreetMap map centered on Karachi. When the map loads, OpenStreetMap may receive standard request information such as your IP address.</li>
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
    <InfoPage title="We’re here to help">
      <div className="contact-page-intro"><p className="lede">Questions about ProcessMap or looking to improve a workflow? Reach Vision71 Technologies and we’ll help you find the right next step.</p></div>
      <div className="contact-layout contact-page-layout">
        <section className="contact-aside contact-page-card">
          <span className="eyebrow">CONTACT DETAILS</span><h2>Start a conversation.</h2>
          <div className="contact-details">
            <div><span className="contact-label">Email us</span><a href="mailto:sales@vision71tech.com">sales@vision71tech.com</a></div>
            <div><span className="contact-label">Visit our website</span><a href="https://vision71tech.com/" target="_blank" rel="noopener noreferrer">vision71tech.com <I.arrowRight size={14} /></a></div>
            <div><span className="contact-label">Based in</span><span>Karachi, Pakistan</span></div>
          </div>
        </section>
        <section className="contact-cta-card"><span className="eyebrow">HOW CAN WE HELP?</span><h2>Tell us what you have in mind.</h2><p>From a product question to a custom workflow, send a few details and our team can point you in the right direction.</p><button className="btn primary" onClick={() => nav('enquiry')}>Send an enquiry <I.arrowRight size={16} /></button></section>
      </div>
      <section className="contact-map-section" aria-labelledby="contact-map-title">
        <div className="contact-map-heading">
          <div><span className="eyebrow">OUR LOCATION</span><h2 id="contact-map-title">Sindhi Muslim Cooperative Housing Society, Block A</h2><p>Karachi, Pakistan</p></div>
          <a className="btn contact-map-link" href="https://www.openstreetmap.org/?mlat=24.8624&amp;mlon=67.05426#map=16/24.8624/67.05426" target="_blank" rel="noopener noreferrer">Open map <I.arrowRight size={14} /></a>
        </div>
        <div className="contact-map-frame">
          <iframe
            title="Map showing Karachi, Pakistan"
            src="https://www.openstreetmap.org/export/embed.html?bbox=67.0420%2C24.8510%2C67.0670%2C24.8740&amp;layer=mapnik&amp;marker=24.8624%2C67.05426"
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        </div>
      </section>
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
