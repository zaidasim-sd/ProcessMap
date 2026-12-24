import { useSyncExternalStore } from 'react';
import { uid } from './engine/build';
import { emptyFinance } from './engine/finance';
import type { Process } from './engine/types';
import { flagshipPair, scenarioDefaults } from './data/templates';

export interface Prefs {
  workspaceName: string;
  defaultCurrency: string;
  workingHoursPerDay: number;
  onboardingDone: boolean;
  analyticsConsent: boolean | null;
}

export interface AppState {
  processes: Record<string, Process>;
  prefs: Prefs;
  lastOpened?: string;
}

const KEY = 'processmap.workspace.v1';

function seed(): AppState {
  const [c, p] = flagshipPair();
  return {
    processes: { [c.id]: c, [p.id]: p },
    prefs: { workspaceName: 'Demo workspace', defaultCurrency: 'USD', workingHoursPerDay: 8, onboardingDone: false, analyticsConsent: null },
  };
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as AppState;
      if (s && s.processes && s.prefs) return s;
    }
  } catch {
    /* storage unavailable: run in memory */
  }
  return seed();
}

let state: AppState = load();
const listeners = new Set<() => void>();
let saveTimer: number | undefined;
export let lastSaved = Date.now();
export let storageOk = true;

function persist() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      storageOk = true;
    } catch {
      storageOk = false;
    }
    lastSaved = Date.now();
    emit();
  }, 250);
}
function emit() {
  for (const l of listeners) l();
}
function set(next: AppState) {
  state = next;
  emit();
  persist();
}

export const getState = () => state;
export function useStore<T>(sel: (s: AppState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}

/* ---------- Undo / redo (per process, in memory) ---------- */
const past = new Map<string, Process[]>();
const future = new Map<string, Process[]>();
let lastKey: { id: string; key: string; at: number } | null = null;

function pushHistory(id: string, prev: Process) {
  const st = past.get(id) || [];
  st.push(prev);
  if (st.length > 100) st.shift();
  past.set(id, st);
  future.set(id, []);
}

export const canUndo = (id: string) => (past.get(id) || []).length > 0;
export const canRedo = (id: string) => (future.get(id) || []).length > 0;

/**
 * Update a process. history=true records an undo step; edits sharing a coalesce key
 * within a short window (typing in a field) form one undo step.
 */
export function updateProcess(id: string, fn: (p: Process) => Process, opts: { history?: boolean; coalesce?: string } = { history: true }) {
  const prev = state.processes[id];
  if (!prev) return;
  const next = fn(prev);
  if (next === prev) return;
  if (opts.history !== false) {
    const now = Date.now();
    const same = opts.coalesce && lastKey && lastKey.id === id && lastKey.key === opts.coalesce && now - lastKey.at < 1200;
    if (!same) pushHistory(id, prev);
    lastKey = opts.coalesce ? { id, key: opts.coalesce, at: now } : null;
  }
  set({ ...state, processes: { ...state.processes, [id]: { ...next, updatedAt: Date.now() } } });
}

/** Record the current state as an undo step without changing it (e.g. before a drag). */
export function checkpoint(id: string) {
  const p = state.processes[id];
  if (p) pushHistory(id, p);
  lastKey = null;
}

export function undo(id: string) {
  const st = past.get(id) || [];
  const prev = st.pop();
  if (!prev) return;
  future.set(id, [...(future.get(id) || []), state.processes[id]]);
  lastKey = null;
  set({ ...state, processes: { ...state.processes, [id]: prev } });
}
export function redo(id: string) {
  const st = future.get(id) || [];
  const next = st.pop();
  if (!next) return;
  (past.get(id) || past.set(id, []).get(id)!).push(state.processes[id]);
  lastKey = null;
  set({ ...state, processes: { ...state.processes, [id]: next } });
}

/* ---------- Workspace operations ---------- */
export function addProcess(p: Process) {
  set({ ...state, processes: { ...state.processes, [p.id]: p } });
  return p.id;
}

export function removeProcess(id: string) {
  const ps = { ...state.processes };
  const p = ps[id];
  delete ps[id];
  for (const k of Object.keys(ps)) {
    if (ps[k].proposedId === id) ps[k] = { ...ps[k], proposedId: null };
    if (ps[k].baseId === id) ps[k] = { ...ps[k], baseId: null };
  }
  if (p?.proposedId && ps[p.proposedId]) ps[p.proposedId] = { ...ps[p.proposedId], baseId: null };
  set({ ...state, processes: ps });
}

export function duplicateProcess(id: string, asProposed = false): string | null {
  const src = state.processes[id];
  if (!src) return null;
  const copy: Process = JSON.parse(JSON.stringify(src));
  copy.id = uid('p');
  copy.createdAt = copy.updatedAt = Date.now();
  copy.version = 1;
  copy.isDemo = src.isDemo;
  copy.visibility = 'private';
  if (asProposed) {
    copy.variant = 'proposed';
    copy.baseId = src.id;
    copy.proposedId = null;
    copy.finance = undefined;
    copy.scenarios = undefined;
    const processes = { ...state.processes, [copy.id]: copy, [src.id]: { ...src, proposedId: copy.id, finance: src.finance ?? emptyFinance(), scenarios: src.scenarios ?? scenarioDefaults() } };
    set({ ...state, processes });
  } else {
    copy.name = `${src.name} (copy)`;
    copy.variant = 'current';
    copy.baseId = null;
    copy.proposedId = null;
    set({ ...state, processes: { ...state.processes, [copy.id]: copy } });
  }
  return copy.id;
}

export function setPrefs(p: Partial<Prefs>) {
  set({ ...state, prefs: { ...state.prefs, ...p } });
}
export function setLastOpened(id: string) {
  if (state.lastOpened !== id) {
    state = { ...state, lastOpened: id };
    persist();
  }
}

export function resetDemo() {
  const s = seed();
  for (const id of Object.keys(s.processes)) {
    past.delete(id);
    future.delete(id);
  }
  s.prefs.onboardingDone = state.prefs.onboardingDone;
  s.prefs.analyticsConsent = state.prefs.analyticsConsent;
  const demoIds = new Set(Object.keys(s.processes));
  const processes = Object.fromEntries(
    Object.entries(state.processes)
      .filter(([id]) => !demoIds.has(id))
      .map(([id, process]) => [id, {
        ...process,
        baseId: process.baseId && demoIds.has(process.baseId) ? null : process.baseId,
        proposedId: process.proposedId && demoIds.has(process.proposedId) ? null : process.proposedId,
      }]),
  );
  set({ ...s, processes: { ...processes, ...s.processes } });
}

export function importProcess(json: string): string {
  const p = JSON.parse(json) as Process;
  if (!p || !Array.isArray(p.nodes) || !Array.isArray(p.edges) || !p.settings) throw new Error('This file is not a ProcessMap process model.');
  p.id = uid('p');
  p.baseId = null;
  p.proposedId = null;
  p.variant = p.variant === 'proposed' ? 'proposed' : 'current';
  p.visibility = 'private';
  p.departments = p.departments || [];
  p.updatedAt = Date.now();
  return addProcess(p);
}

/* ---------- Cross-view focus request (e.g. "Show on map" from the analysis view) ---------- */
let pending: { ids: string[]; key: string } | null = null;
export const requestFocus = (ids: string[], key: string) => {
  pending = { ids, key };
};
export const takeFocus = () => {
  const p = pending;
  pending = null;
  return p;
};
