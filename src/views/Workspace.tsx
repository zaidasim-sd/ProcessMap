import { useEffect, useMemo, useRef, useState } from 'react';
import { track } from '../analytics';
import { Diagram } from '../components/Diagram';
import { ExportModal } from '../components/ExportModal';
import { I } from '../components/Icons';
import { AppLayout, Footer, PublicHeader } from '../components/Site';
import { Empty, Modal, NumField, SelectField, TextField, Toggle, toast } from '../components/ui';
import { instantiate, TEMPLATES, type TemplateInfo } from '../data/templates';
import { generateProcessFromWords } from '../ai/generateProcess';
import { makeProcess } from '../engine/build';
import { defaultSettings } from '../engine/build';
import type { Process } from '../engine/types';
import { CURRENCIES } from '../engine/units';
import { nav } from '../router';
import { addProcess, duplicateProcess, getState, importProcess, removeProcess, resetDemo, setPrefs, updateProcess, useStore } from '../store';

export function createBlank(): string {
  const prefs = getState().prefs;
  const p = makeProcess({ name: 'Untitled process', nodes: [], edges: [], departments: [], settings: defaultSettings({ currency: prefs.defaultCurrency, workingHoursPerDay: prefs.workingHoursPerDay }) });
  addProcess(p);
  track('blank_process_created');
  return p.id;
}

export function applyTemplate(t: TemplateInfo) {
  const p = instantiate(t);
  p.settings.currency = getState().prefs.defaultCurrency === 'USD' ? p.settings.currency : p.settings.currency;
  addProcess(p);
  track('template_selected', { template_id: t.id });
  nav('map', p.id);
}

function SortMenu({ value, onChange }: { value: 'recent' | 'name'; onChange: (value: 'recent' | 'name') => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const selected = value === 'recent' ? 'Recently edited' : 'Name A–Z';

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="process-sort" ref={root}>
      <span className="sort-caption" id="process-sort-label">Sort by</span>
      <div className="sort-picker">
        <button
          ref={trigger}
          type="button"
          className="sort-trigger"
          aria-labelledby="process-sort-label process-sort-value"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); } }}
        >
          <span id="process-sort-value">{selected}</span>
          <I.chevronDown size={15} />
        </button>
        {open && <div className="sort-menu" role="menu" aria-labelledby="process-sort-label">
          {([['recent', 'Recently edited'], ['name', 'Name A–Z']] as const).map(([option, label]) => (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={value === option}
              className={value === option ? 'selected' : ''}
              onClick={() => { onChange(option); setOpen(false); trigger.current?.focus(); }}
            >
              <span>{label}</span>{value === option && <I.check size={15} />}
            </button>
          ))}
        </div>}
      </div>
    </div>
  );
}

export function StartView() {
  const tpl = TEMPLATES.find((t) => t.id === 'purchase')!;
  const preview = useMemo(() => tpl.build!(), [tpl]);
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiConsent, setAiConsent] = useState(false);

  async function handleGenerateFromWords() {
    if (!aiText.trim() || !aiConsent || aiBusy) return;
    setAiError('');
    setAiBusy(true);
    try {
      const p = await generateProcessFromWords(aiText.trim());
      addProcess(p);
      nav('map', p.id);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not generate process map.');
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="public">
      <PublicHeader />
      <main className="start-page">
        <h1>How would you like to begin?</h1>
        <p className="muted">Nothing to install and no registration. You can change direction at any time.</p>
        <section className="card ai-start-card">
          <h2 style={{ marginTop: 0 }}>Describe a process in plain words</h2>
          <p className="muted">Describe the steps in everyday words. Review the editable map before using it.</p>
          <textarea
            aria-label="Describe how the process works"
            aria-describedby={aiError ? 'ai-start-error' : 'ai-start-privacy'}
            rows={3}
            style={{ width: '100%', marginBottom: 10 }}
            value={aiText}
            onChange={(e) => setAiText(e.target.value)}
            placeholder="For example: A customer submits an order, finance checks payment, if approved warehouse packs and ships, otherwise support notifies the customer."
          />
          <div className="notice ai-privacy-notice" id="ai-start-privacy">
            <strong>Before you generate</strong>
            <span>Your description will be sent securely to Vision71’s AI service to prepare a process map. Do not include confidential or personal information. AI suggestions and any times should be reviewed; unspecified values remain unknown.</span>
          </div>
          <label className="ai-consent"><input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} /><span>I understand my description will be sent to the AI service.</span></label>
          <div className="row gap8" style={{ alignItems: 'center' }}>
            <button className="btn primary" disabled={aiBusy || !aiText.trim() || !aiConsent} onClick={() => void handleGenerateFromWords()}>
              {aiBusy ? 'Generating map…' : 'Generate interactive map'}
            </button>
          </div>
          {aiBusy && <div className="process-generation-status" role="status" aria-live="polite">
            <div className="process-loader" aria-hidden="true">
              <span /><i /><span /><i /><span />
            </div>
            <div>
              <strong>Building your process map</strong>
              <p>Organising the steps and decisions from your description. This can take a few moments.</p>
            </div>
          </div>}
          {aiError && <p id="ai-start-error" className="notice amber" role="alert">{aiError}</p>}
        </section>
        <div className="start-grid">
          <button className="start-card" onClick={() => nav('map', createBlank())}>
            <div className="start-visual blank">
              <span />
            </div>
            <strong>Start with a blank canvas</strong>
            <span className="muted">Map a process of your own from the first step.</span>
          </button>
          <button className="start-card" onClick={() => nav('templates')}>
            <div className="start-visual tpls">
              <span />
              <span />
              <span />
            </div>
            <strong>Use a business process template</strong>
            <span className="muted">Purchasing, sales, finance, logistics and more.</span>
          </button>
          <button
            className="start-card"
            onClick={() => {
              track('demo_opened');
              nav('map', 'demo-current');
            }}
          >
            <Diagram process={preview} className="start-visual thumb" opts={{ showMeta: false, compact: 4 }} />
            <strong>Explore an interactive example</strong>
            <span className="muted">A purchasing process with a proposed improvement, ready to analyse.</span>
          </button>
        </div>
      </main>
      <Footer />
    </div>
  );
}

export function TemplatesView() {
  const [cat, setCat] = useState('All');
  const [page, setPage] = useState(1);
  const ready = TEMPLATES.filter((t) => t.build);
  const planned = TEMPLATES.filter((t) => t.planned);
  const cats = ['All', ...new Set(ready.map((t) => t.category))];
  const previews = useMemo(() => new Map(ready.map((t) => [t.id, t.build!()])), []); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = ready.filter((t) => cat === 'All' || t.category === cat);
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(shown.length / pageSize));
  const visiblePage = Math.min(page, pageCount);
  const visibleTemplates = shown.slice((visiblePage - 1) * pageSize, visiblePage * pageSize);
  const shownPlanned = planned.filter((t) => cat === 'All' || t.category === cat);
  return (
    <AppLayout view="templates" title="Templates">
      <p className="muted lead-in">Every template uses a fictional organisation and fictional assumptions. Use one as a starting point, then change anything.</p>
      <div className="chip-row" role="group" aria-label="Filter by category">
        {cats.map((c) => (
          <button key={c} className={`chip${cat === c ? ' on' : ''}`} aria-pressed={cat === c} onClick={() => { setCat(c); setPage(1); }}>
            {c}
          </button>
        ))}
      </div>
      <div className="tpl-grid">
        {visibleTemplates.map((t) => {
          const p = previews.get(t.id)!;
          return (
            <article key={t.id} className="tpl-card">
              <Diagram process={p} className="thumb" opts={{ showMeta: false, compact: 4 }} />
              <div className="tpl-body">
                <div className="row spread">
                  <span className="muted small">{t.category}</span>
                  <span className="muted small">{t.complexity}</span>
                </div>
                <h2>{t.name}</h2>
                <p>{t.summary}</p>
                <div className="row spread">
                  <span className="muted small">{p.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).length} steps</span>
                  <button className="btn sm" onClick={() => applyTemplate(t)}>
                    Use template
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {pageCount > 1 && <nav className="pagination template-pagination" aria-label="Template pages">
        <span className="muted small">Showing {(visiblePage - 1) * pageSize + 1}–{Math.min(visiblePage * pageSize, shown.length)} of {shown.length} templates</span>
        <div className="row gap8">
          <button className="btn sm" disabled={visiblePage === 1} onClick={() => setPage((n) => Math.max(1, n - 1))}>Previous</button>
          <span className="pagination-current" aria-live="polite">Page {visiblePage} of {pageCount}</span>
          <button className="btn sm" disabled={visiblePage === pageCount} onClick={() => setPage((n) => Math.min(pageCount, n + 1))}>Next</button>
        </div>
      </nav>}
      {shownPlanned.length > 0 && (
        <section className="planned">
          <h2>Planned templates</h2>
          <p className="muted">Not yet available.</p>
          <ul>
            {shownPlanned.map((t) => (
              <li key={t.id}>
                <span>{t.name}</span>
                <span className="muted small">{t.category}</span>
                <span className="tag">Planned</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppLayout>
  );
}

function ProcCard({ p, onExport }: { p: Process; onExport: (p: Process) => void }) {
  const [menu, setMenu] = useState(false);
  const [rename, setRename] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const steps = p.nodes.filter((n) => !['start', 'end', 'annotation'].includes(n.type)).length;
  return (
    <article className="proc-card">
      <button className="thumb-btn" onClick={() => nav('map', p.id)} aria-label={`Open ${p.name}`}>
        {p.nodes.length ? <Diagram process={p} className="thumb" opts={{ showMeta: false, compact: 4 }} /> : <div className="thumb empty-thumb">Empty canvas</div>}
      </button>
      <div className="proc-body">
        {rename ? (
          <input
            className="cell-input"
            autoFocus
            aria-label="Process name"
            defaultValue={p.name}
            onBlur={(e) => {
              updateProcess(p.id, (x) => ({ ...x, name: e.target.value.trim() || x.name }));
              setRename(false);
            }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        ) : (
          <h3>
            <button className="link-btn plain" onClick={() => nav('map', p.id)}>
              {p.name}
            </button>
          </h3>
        )}
        <div className="muted small">
          {p.variant === 'proposed' ? 'Proposed · ' : ''}
          {p.category ? `${p.category} · ` : ''}
          {steps} steps · edited {new Date(p.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
        </div>
      </div>
      <div className="card-menu">
        <button className="icon-btn sm" aria-label={`Actions for ${p.name}`} aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <I.more />
        </button>
        {menu && (
          <div className="menu" role="menu" onMouseLeave={() => setMenu(false)}>
            <button role="menuitem" onClick={() => nav('map', p.id)}>
              Open
            </button>
            <button role="menuitem" onClick={() => { setRename(true); setMenu(false); }}>
              Rename
            </button>
            <button
              role="menuitem"
              onClick={() => {
                duplicateProcess(p.id);
                track('process_duplicated');
                setMenu(false);
                toast('Process duplicated');
              }}
            >
              Duplicate
            </button>
            <button role="menuitem" onClick={() => { updateProcess(p.id, (x) => ({ ...x, archived: !x.archived })); setMenu(false); }}>
              {p.archived ? 'Restore' : 'Archive'}
            </button>
            <button role="menuitem" onClick={() => { onExport(p); setMenu(false); }}>
              Export
            </button>
            <button role="menuitem" className="danger" onClick={() => { setConfirm(true); setMenu(false); }}>
              Delete
            </button>
          </div>
        )}
      </div>
      {confirm && (
        <Modal
          title={`Delete “${p.name}”?`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button className="btn ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button className="btn danger-solid" onClick={() => removeProcess(p.id)}>
                Delete permanently
              </button>
            </>
          }
        >
          <p>The process is removed from this browser and cannot be recovered. Archive it instead if you may need it later.</p>
        </Modal>
      )}
    </article>
  );
}

export function ProcessesView() {
  const procs = useStore((s) => s.processes);
  const [exp, setExp] = useState<Process | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');
  const [page, setPage] = useState(1);
  const fileRef = useRef<HTMLInputElement>(null);
  const list = Object.values(procs).sort((a, b) => sort === 'recent' ? b.updatedAt - a.updatedAt : a.name.localeCompare(b.name));
  const active = list.filter((p) => !p.archived);
  const archived = list.filter((p) => p.archived);
  const query = search.trim().toLocaleLowerCase();
  const filtered = active.filter((p) => !query || `${p.name} ${p.category ?? ''} ${p.variant}`.toLocaleLowerCase().includes(query));
  const recent = filtered.slice(0, 3);
  const rest = filtered.slice(3);
  const pageSize = 9;
  const pageCount = Math.max(1, Math.ceil(rest.length / pageSize));
  const visiblePage = Math.min(page, pageCount);
  const pageItems = rest.slice((visiblePage - 1) * pageSize, visiblePage * pageSize);
  return (
    <AppLayout
      view="processes"
      title="My Processes"
      actions={
        <>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <I.doc size={15} />
            Import JSON
          </button>
          <button className="btn" onClick={() => nav('templates')}>
            <I.diagram size={15} />
            Templates
          </button>
          <button className="btn primary" onClick={() => nav('map', createBlank())}>
            <I.plus size={16} /> Create process
          </button>
        </>
      }
    >
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const id = importProcess(await f.text());
            toast('Process imported');
            nav('map', id);
          } catch (err) {
            toast((err as Error).message || 'That file could not be imported', 'warn');
          }
          e.target.value = '';
        }}
      />
      <p className="muted lead-in">Processes in this demonstration workspace are saved in this browser only. They are private and never published.</p>
      {active.length > 0 && (
        <div className="process-toolbar">
          <label className="process-search">
            <I.search size={16} />
            <input aria-label="Search processes" placeholder="Search processes" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </label>
          <SortMenu value={sort} onChange={(next) => { setSort(next); setPage(1); }} />
          <span className="muted small process-count" aria-live="polite">{filtered.length} {filtered.length === 1 ? 'process' : 'processes'}</span>
        </div>
      )}
      {active.length === 0 ? (
        <Empty title="No saved processes" action={<div className="row gap8"><button className="btn primary" onClick={() => nav('map', createBlank())}>Start with a blank canvas</button><button className="btn" onClick={() => nav('templates')}>Explore templates</button></div>}>
          Start with a blank canvas or explore a ready-made business template.
        </Empty>
      ) : (
        <>
          <h2 className="sec-title">Recently edited</h2>
          {recent.length > 0 && <div className="proc-grid">
            {recent.map((p) => (
              <ProcCard key={p.id} p={p} onExport={setExp} />
            ))}
          </div>}
          {filtered.length === 0 ? <Empty title="No matching processes">Try a different name or clear your search.</Empty> : null}
          {rest.length > 0 && (
            <>
              <h2 className="sec-title">All saved processes <span className="section-count">{rest.length}</span></h2>
              <div className="proc-grid">
                {pageItems.map((p) => (
                  <ProcCard key={p.id} p={p} onExport={setExp} />
                ))}
              </div>
              {pageCount > 1 && <nav className="pagination" aria-label="Process pages">
                <span className="muted small">Showing {(visiblePage - 1) * pageSize + 1}–{Math.min(visiblePage * pageSize, rest.length)} of {rest.length}</span>
                <div className="row gap8">
                  <button className="btn sm" disabled={visiblePage === 1} onClick={() => setPage((n) => Math.max(1, n - 1))}>Previous</button>
                  <span className="pagination-current" aria-live="polite">Page {visiblePage} of {pageCount}</span>
                  <button className="btn sm" disabled={visiblePage === pageCount} onClick={() => setPage((n) => Math.min(pageCount, n + 1))}>Next</button>
                </div>
              </nav>}
            </>
          )}
        </>
      )}
      {archived.length > 0 && (
        <section>
          <button className="link-btn" aria-expanded={showArchived} onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'Hide' : 'Show'} archived ({archived.length})
          </button>
          {showArchived && (
            <div className="proc-grid">
              {archived.map((p) => (
                <ProcCard key={p.id} p={p} onExport={setExp} />
              ))}
            </div>
          )}
        </section>
      )}
      {exp && <ExportModal process={exp} onClose={() => setExp(null)} />}
    </AppLayout>
  );
}

export function SharedView() {
  const procs = useStore((s) => s.processes);
  const marked = Object.values(procs).filter((p) => p.visibility !== 'private');
  return (
    <AppLayout view="shared" title="Shared Processes">
      <Empty title="Nothing has been shared with you">
        Shared processes need accounts and secure storage, which this prototype does not include. Processes are private by default and are never published automatically.
      </Empty>
      {marked.length > 0 && (
        <section className="card">
          <h2>Marked for sharing by you</h2>
          <p className="muted">These processes have sharing turned on, but no link exists until accounts are enabled.</p>
          <ul className="plain">
            {marked.map((p) => (
              <li key={p.id}>
                <button className="link-btn" onClick={() => nav('map', p.id)}>
                  {p.name}
                </button>{' '}
                <span className="muted small">· {p.visibility === 'shared-edit' ? 'can edit' : 'can view'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppLayout>
  );
}

export function SettingsView() {
  const prefs = useStore((s) => s.prefs);
  const [confirm, setConfirm] = useState(false);
  return (
    <AppLayout view="preferences" title="Settings">
      <div className="settings-grid">
        <section className="card">
          <h2>Workspace</h2>
          <TextField label="Workspace name" value={prefs.workspaceName} onChange={(v) => setPrefs({ workspaceName: v })} />
          <SelectField label="Default currency for new processes" value={prefs.defaultCurrency} options={CURRENCIES.filter((c) => c !== 'CUSTOM').map((c) => ({ value: c, label: c }))} onChange={(v) => setPrefs({ defaultCurrency: v })} />
          <NumField label="Default working hours per business day" min={1} max={24} value={prefs.workingHoursPerDay} onChange={(v) => v !== null && setPrefs({ workingHoursPerDay: v })} />
        </section>
        <section className="card">
          <h2>Privacy</h2>
          <Toggle
            label="Record anonymous usage events"
            desc="In this prototype, events stay in this browser tab and are never sent. They never include process names, step text or figures."
            checked={prefs.analyticsConsent !== false}
            onChange={(v) => setPrefs({ analyticsConsent: v })}
          />
          <button className="link-btn" onClick={() => setPrefs({ onboardingDone: false })}>
            Show the editor introduction again
          </button>
        </section>
        <section className="card">
          <h2>Account</h2>
          <p className="muted">You are using a demonstration workspace without an account. Registration, saved processes across devices and team workspaces are planned.</p>
          <button className="btn ghost sm" onClick={() => nav('plans')}>
            See free and professional access
          </button>
        </section>
        <section className="card">
          <h2>Data in this browser</h2>
          <p className="muted">Reset restores the original demonstration processes. Processes you created are kept in this browser.</p>
          <button className="btn ghost sm danger" onClick={() => setConfirm(true)}>
            Reset demonstration
          </button>
        </section>
      </div>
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
                  toast('Demonstration reset');
                }}
              >
                Reset
              </button>
            </>
          }
        >
          <p>The original demonstration processes will be restored. Your processes will be kept; changes made to the demonstration processes will be replaced.</p>
        </Modal>
      )}
    </AppLayout>
  );
}
