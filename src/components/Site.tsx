import { useState, type ReactNode } from 'react';
import { nav, type View } from '../router';
import { I, Logo } from './Icons';

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="pub-header">
      <button className="brand" onClick={() => nav('home')} aria-label="ProcessMap home">
        <Logo />
        <span>ProcessMap</span>
      </button>
      <nav className={`pub-nav${open ? ' open' : ''}`} aria-label="Main">
        <div className="pub-links">
          <button onClick={() => nav('templates')}>Templates</button>
          <button onClick={() => nav('plans')}>Free access</button>
          <button onClick={() => nav('about')}>About</button>
        </div>
        <div className="pub-actions">
          <button className="btn sm" onClick={() => nav('start')}>
            Create a process
          </button>
          <button className="btn primary sm" onClick={() => nav('map', 'demo-current')}>
            Explore live demo
          </button>
        </div>
      </nav>
      <button className="icon-btn menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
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
    ['Product feedback', 'feedback'],
  ];
  return (
    <footer className="site-footer">
      <div className="footer-brand-block">
        <div className="brand static">
          <Logo size={18} />
          <span>ProcessMap</span>
        </div>
        <p className="muted small">A product by Vision71 Technologies. Prototype for evaluation.</p>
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
          <Logo />
          <span>ProcessMap</span>
        </button>
        <nav className="app-nav" aria-label="Workspace">
          {APP_NAV.map(([l, v]) => (
            <button key={v} className={view === v ? 'on' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => nav(v)}>
              {l}
            </button>
          ))}
        </nav>
        <div className="app-header-meta">
          <button className="link-btn sm hide-sm" onClick={() => nav('plans')}>
            Plans
          </button>
          <span className="demo-chip" title="No account needed. This is a demonstration workspace.">
            Demo workspace
          </span>
        </div>
      </header>
      <main className="page app-page">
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

export function InfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="public">
      <PublicHeader />
      <main className="info-page">
        <h1>{title}</h1>
        {children}
      </main>
      <Footer />
    </div>
  );
}
