import { useState, type ReactNode } from 'react';
import { nav, useRoute, type View } from '../router';
import { I } from './Icons';

const PROCESSMAP_LOGO = '/Forest Green ProcessMap Logo.png';
const NAVBAR_LOGO = '/Forest Green ProcessMap Logo.png';
const FOOTER_LOGO = '/ProcessMap Flowchart Logo (2).png';
const VISION71_WEBSITE = 'https://vision71tech.com/';

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  const route = useRoute();
  const link = (label: string, view: View) => (
    <button key={view} className={route.view === view ? 'on' : ''} aria-current={route.view === view ? 'page' : undefined} onClick={() => { nav(view); setOpen(false); }}>
      {label}
    </button>
  );
  return (
    <header className="pub-header">
      <button className="brand" onClick={() => nav('home')} aria-label="ProcessMap home">
        <img className="processmap-wordmark" src={NAVBAR_LOGO} alt="ProcessMap home" />
      </button>
      <nav id="public-navigation" className={`pub-nav${open ? ' open' : ''}`} aria-label="Main">
        <div className="pub-links">
          {link('Templates', 'templates')}
          {link('Free access', 'plans')}
          {link('About', 'about')}
        </div>
        <div className="pub-actions">
          <button className="btn primary sm" onClick={() => { nav('contact'); setOpen(false); }}>
            Contact us
          </button>
        </div>
      </nav>
      <button className="icon-btn menu-btn" aria-label={open ? 'Close navigation menu' : 'Open navigation menu'} aria-controls="public-navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
        <I.menu />
      </button>
    </header>
  );
}

export function Footer() {
  const links: [string, View][] = [
    ['About', 'about'],
    ['Privacy', 'privacy'],
    ['Terms', 'terms'],
    ['Contact', 'contact'],
  ];
  return (
    <footer className="site-footer">
      <div className="footer-brand-block">
        <button className="brand static footer-home" onClick={() => nav('home')} aria-label="ProcessMap home">

          <img className="processmap-wordmark footer-wordmark" src={FOOTER_LOGO} alt="ProcessMap home" />
        </button>
        <p className="muted small">A ProcessMap prototype for evaluation.</p>
      </div>
      <div className="footer-navigation">
        <span>Explore</span>
        <nav aria-label="Footer">
          {links.map(([l, v]) => (
            <button key={v} className="link-btn" onClick={() => nav(v)}>{l}</button>
          ))}
        </nav>
      </div>
      <div className="footer-contact"><span>Have a question?</span><button className="link-btn" onClick={() => nav('contact')}>Talk to Vision71 <I.arrowRight size={14} /></button></div>
      <div className="footer-bottom">
        <div className="footer-powered-by"><span>Powered by</span><a className="vision71-logo-link footer-vision71-link" href={VISION71_WEBSITE} target="_blank" rel="noopener noreferrer" aria-label="Visit Vision71 Technologies website"><img src="/vision71-logo-white.png" alt="Vision71 Technologies" /></a></div>
        <p>© 2026 Vision71 Technologies. All rights reserved.</p>
      </div>
    </footer>
  );
}

const APP_NAV: [string, View][] = [
  ['My Processes', 'processes'],
  ['Templates', 'templates'],
  ['Shared Processes', 'shared'],
  ['Settings', 'preferences'],
];

export function AppLayout({ view, children, title, actions }: { view: View; children: ReactNode; title?: string; actions?: ReactNode }) {
  return (
    <div className="app-layout">
      <header className="app-header">
        <button className="brand" onClick={() => nav('home')} aria-label="ProcessMap home">
          <img className="processmap-wordmark" src={PROCESSMAP_LOGO} alt="ProcessMap home" />

        </button>
        <nav className="app-nav" aria-label="Workspace">
          {APP_NAV.map(([l, v]) => (
            <button key={v} className={view === v ? 'on' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => nav(v)}>
              {l}
            </button>
          ))}
        </nav>
        <div className="app-header-meta">
          <button className="header-plan-link hide-sm" onClick={() => nav('plans')}>
            Plans <I.arrowRight size={13} />
          </button>
          <span className="demo-chip" title="No account needed. This is a demonstration workspace.">
            <span className="demo-chip-dot" aria-hidden="true" />
            Demo workspace
          </span>
        </div>
      </header>
      <main className="page app-page" data-view={view}>
        {(title || actions) && (
          <div className="page-head">
            {title && <h1>{title}</h1>}
            {actions && <div className="row gap8 wrap">{actions}</div>}
          </div>
        )}
        {children}
      </main>
      <Footer />
    </div>
  );
}

export function InfoPage({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className="public">
      <PublicHeader />
      <main className={`info-page${className ? ` ${className}` : ''}`}>
        <h1>{title}</h1>
        {children}
      </main>
      <Footer />
    </div>
  );
}
