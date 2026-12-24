import { useEffect, useState, type ReactNode } from 'react';
import type { Process } from '../engine/types';
import { nav, type View } from '../router';
import { canRedo, canUndo, redo, resetDemo, undo, updateProcess, useStore, lastSaved, storageOk, getState } from '../store';
import { I } from './Icons';
import { ExportModal } from './ExportModal';
import { ShareModal } from './ShareModal';
import { Modal } from './ui';
import { track } from '../analytics';

const TABS: { v: View; label: string }[] = [
  { v: 'map', label: 'Map' },
  { v: 'analysis', label: 'Analysis' },
  { v: 'compare', label: 'Compare' },
  { v: 'document', label: 'Document' },
  { v: 'report', label: 'Report' },
];

export function DemoBanner() {
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem('pm.banner') === '1';
    } catch {
      return false;
    }
  });
  const [confirm, setConfirm] = useState(false);
  if (hidden) return null;
  return (
    <div className="demo-banner">
      <span>
        <strong>You're exploring a demonstration workspace.</strong>
        <span className="banner-more"> Everything you change stays in this browser. Please use fictional data, not confidential business information.</span>
      </span>
      <span className="row gap8">
        <button className="btn ghost sm" onClick={() => setConfirm(true)}>
          <I.reset size={15} /> Reset<span className="banner-more"> demonstration</span>
        </button>
        <button
          className="icon-btn sm"
          aria-label="Hide this notice"
          onClick={() => {
            setHidden(true);
            try {
              sessionStorage.setItem('pm.banner', '1');
            } catch {
              /* ignore */
            }
          }}
        >
          <I.close size={15} />
        </button>
      </span>
      {confirm && (
        <Modal
          title="Reset the demonstration?"
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  resetDemo();
                  setConfirm(false);
                  nav('map', 'demo-current');
                }}
              >
                Reset demonstration
              </button>
            </>
          }
        >
          <p>The original demonstration processes will be restored. Your processes will be kept; changes made to the demonstration processes will be replaced.</p>
        </Modal>
      )}
    </div>
  );
}

export function SaveStatus() {
  const [, tick] = useState(0);
  useStore((s) => s.processes);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);
  if (!storageOk) return <span className="save-status warn" title="This browser is not allowing local storage. Changes last until the page is closed.">Not saved: storage unavailable</span>;
  const ago = Math.round((Date.now() - lastSaved) / 1000);
  return (
    <span className="save-status" title="Saved in this browser only. Nothing is sent to a server.">
      <I.check size={14} /> {ago < 2 ? 'Saved' : 'Saved in this browser'}
    </span>
  );
}

export function ProcessShell({ process, view, children, extra }: { process: Process; view: View; children: ReactNode; extra?: ReactNode }) {
  const [modal, setModal] = useState<'share' | 'export' | null>(null);
  useStore((s) => s.processes[process.id]); // re-render for undo availability
  const ws = useStore((s) => s.prefs.workspaceName);
  const pair = getState().processes;
  const partner = process.variant === 'current' ? (process.proposedId ? pair[process.proposedId] : null) : process.baseId ? pair[process.baseId] : null;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="tb-left">
          <button className="logo-btn process-shell-home" onClick={() => nav('home')} aria-label="ProcessMap home">
            <img className="processmap-wordmark" src="/Forest Green ProcessMap Logo.png" alt="ProcessMap home" />
          </button>
          <span className="ws-name">{ws}</span>
          <span className="sep">/</span>
          <input
            className="title-input"
            aria-label="Process name"
            value={process.name}
            onChange={(e) => updateProcess(process.id, (p) => ({ ...p, name: e.target.value }), { coalesce: 'name' })}
          />
          <span className={`variant ${process.variant}`} title={process.variant === 'proposed' ? 'A proposed alternative. Modelled, not implemented.' : 'The process as it works today.'}>
            {process.variant === 'proposed' ? 'Proposed' : 'Current'}
          </span>
          {partner && (
            <button className="link-btn sm hide-sm" onClick={() => nav(view === 'compare' ? 'compare' : 'map', partner.id)}>
              Open {partner.variant === 'proposed' ? 'proposed' : 'current'}
            </button>
          )}
        </div>
        <nav className="tb-tabs" aria-label="Process views">
          {TABS.map((t) => (
            <button key={t.v} className={view === t.v ? 'on' : ''} aria-current={view === t.v ? 'page' : undefined} onClick={() => nav(t.v, process.id)}>
              {t.label}
            </button>
          ))}
        </nav>
        <div className="tb-right">
          <SaveStatus />
          <button className="icon-btn" data-tip="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo(process.id)} onClick={() => undo(process.id)}>
            <I.undo /><span className="mobile-action-label">Undo</span>
          </button>
          <button className="icon-btn" data-tip="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!canRedo(process.id)} onClick={() => redo(process.id)}>
            <I.redo /><span className="mobile-action-label">Redo</span>
          </button>
          <button
            className="version"
            data-tip="Mark the current state as a new version"
            onClick={() => {
              updateProcess(process.id, (p) => ({ ...p, version: p.version + 1 }));
              track('process_saved');
            }}
          >
            <span>v{process.version}</span><span className="mobile-action-label">Version</span>
          </button>
          {extra}
          <button className="btn ghost sm" aria-label="Share" onClick={() => setModal('share')}>
            <I.share size={16} /> <span className="hide-sm">Share</span><span className="mobile-action-label">Share</span>
          </button>
          <button className="btn ghost sm" onClick={() => setModal('export')}>
            <I.export size={16} /> <span className="hide-sm">Export</span><span className="mobile-action-label">Export</span>
          </button>
          <span className="demo-chip hide-sm" title="No account needed. This is a demonstration workspace.">
            Demo
          </span>
        </div>
      </header>
      {process.isDemo && <DemoBanner />}
      <div className="shell-body">{children}</div>
      {modal === 'share' && <ShareModal process={process} onClose={() => setModal(null)} />}
      {modal === 'export' && <ExportModal process={process} onClose={() => setModal(null)} />}
    </div>
  );
}
