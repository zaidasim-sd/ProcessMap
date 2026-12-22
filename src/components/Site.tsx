import { useState, type ReactNode } from 'react';
import { nav, type View } from '../router';
import { I, Logo } from './Icons';
import { track } from '../analytics';

export function PublicHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="pub-header">
      <button className="brand" onClick={() => nav('home')} aria-label="ProcessMap home">
        <Logo />
        <span>ProcessMap</span>
      </button>
      <button className="icon-btn menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <I.menu />
      </button>
      <nav className={`pub-nav${open ? ' open' : ''}`} aria-label="Main">
        <button onClick={() => { track('primary_action_clicked', { action_key: 'open_templates' }); nav('templates'); }}>Templates</button>
        <button onClick={() => { track('primary_action_clicked', { action_key: 'free_access' }); nav('plans'); }}>Free access</button>
        <button onClick={() => { track('primary_action_clicked', { action_key: 'read_about' }); nav('about'); }}>About</button>
        <button className="btn ghost sm" onClick={() => { track('primary_action_clicked', { action_key: 'start_process' }); nav('start'); }}>
          Create a process
        </button>
        <button className="btn primary sm" onClick={() => { track('primary_action_clicked', { action_key: 'open_demo' }); track('demo_opened'); nav('map', 'demo-current'); }}>
          Explore live demo
        </button>
      </nav>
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
      <div>
        <div className="brand static">
          <Logo size={18} />
          <span>ProcessMap</span>
        </div>
        <p className="muted small">A product by Vision71 Technologies. Prototype for evaluation.</p>
      </div>
      <nav aria-label="Footer">
        {links.map(([l, v]) => (
          <button key={v} className="link-btn" onClick={() => nav(v)}>
            {l}
          </button>
        ))}
      </nav>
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
        <div className="row gap8">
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
