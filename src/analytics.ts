/* Content free, consent based product analytics stored only in this browser. */
import { getState, setPrefs } from './store';

export const EVENT_CATALOGUE = {
  acquisition: ['landing_viewed'],
  engagement: [
    'primary_action_clicked',
    'demo_opened',
    'blank_process_created',
    'template_selected',
    'node_added',
    'connection_created',
    'analysis_opened',
    'comparison_opened',
    'roi_opened',
    'report_previewed',
    'export_completed',
    'process_saved',
    'process_duplicated',
    'process_creation_started',
    'process_draft_created',
    'ai_request_started',
    'ai_request_completed',
  ],
  conversion: ['registration_started', 'registration_completed', 'first_process_saved', 'trial_requested', 'enquiry_submitted', 'customization_requested', 'institutional_demo_requested'],
} as const;

export type EventName = (typeof EVENT_CATALOGUE)[keyof typeof EVENT_CATALOGUE][number];
const ALLOWED_PROPS = new Set(['template_id', 'node_type', 'export_format', 'device', 'view', 'enquiry_type', 'workflow', 'request_kind', 'action_key', 'source', 'campaign', 'visitor_type']);
const ENUM_VALUES: Record<string, string[]> = {
  template_id: ['purchase', 'sales', 'invoice', 'receiving', 'onboarding', 'enquiry'],
  node_type: ['start', 'end', 'activity', 'decision', 'approval', 'waiting', 'document', 'system', 'external', 'annotation'],
  export_format: ['json', 'md', 'report_html', 'csv'],
  view: ['panel', 'dashboard'],
  enquiry_type: ['consultation', 'software', 'automation', 'erp', 'dashboard', 'deployment', 'feature', 'early_access', 'institutional'],
  workflow: ['purchasing', 'sales', 'finance_approvals', 'hr_onboarding', 'logistics', 'software_release_architecture'],
  request_kind: ['generate', 'suggest'],
  action_key: ['paste_notes', 'describe_process', 'choose_template', 'start_process', 'open_demo', 'open_templates', 'free_access', 'read_about'],
  source: ['linkedin', 'search', 'direct', 'referral', 'other'],
  campaign: ['launch_post', 'case_study', 'other', 'none'],
  visitor_type: ['new', 'returning'],
};

export interface AnalyticsEvent {
  name: EventName;
  at: number;
  session: string;
  props: Record<string, string>;
}

const EVENT_KEY = 'processmap.analytics.events.v1';
const SESSION_KEY = 'processmap.analytics.session.v1';
const LAST_SESSION_KEY = 'processmap.analytics.lastSession.v1';
const FIRST_ACTION_KEY = 'processmap.analytics.firstAction.v1';
const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const subs = new Set<() => void>();
const log: AnalyticsEvent[] = loadEvents();

function loadEvents(): AnalyticsEvent[] {
  try {
    if (getState().prefs.analyticsConsent !== true) return [];
    const rows = JSON.parse(localStorage.getItem(EVENT_KEY) || '[]') as AnalyticsEvent[];
    const kept = rows.filter((row) => row && Number.isFinite(row.at) && row.at >= Date.now() - RETENTION_MS && typeof row.name === 'string' && typeof row.session === 'string' && row.props && typeof row.props === 'object');
    if (kept.length !== rows.length) localStorage.setItem(EVENT_KEY, JSON.stringify(kept));
    return kept;
  } catch {
    return [];
  }
}

function sessionId() {
  try {
    let value = sessionStorage.getItem(SESSION_KEY);
    if (!value) {
      value = crypto.randomUUID();
      sessionStorage.setItem(SESSION_KEY, value);
    }
    return value;
  } catch {
    return crypto.randomUUID();
  }
}

export const device = () => (window.innerWidth < 760 ? 'mobile' : window.innerWidth < 1100 ? 'tablet' : 'desktop');

function source() {
  try {
    const tagged = new URLSearchParams(window.location.search).get('utm_source')?.toLowerCase() || '';
    const host = tagged || (document.referrer ? new URL(document.referrer).hostname.toLowerCase() : '');
    if (!host || host === window.location.hostname) return 'direct';
    if (host.includes('linkedin')) return 'linkedin';
    if (['google.', 'bing.', 'duckduckgo.'].some((x) => host.includes(x))) return 'search';
    return ['facebook.', 'instagram.', 'youtube.', 'x.com', 't.co'].some((x) => host.includes(x)) ? 'referral' : 'other';
  } catch {
    return 'direct';
  }
}

function persist() {
  const cutoff = Date.now() - RETENTION_MS;
  while (log.length && log[0].at < cutoff) log.shift();
  if (log.length > 5000) log.splice(0, log.length - 5000);
  try {
    localStorage.setItem(EVENT_KEY, JSON.stringify(log));
  } catch {
    /* The current session remains usable if browser storage is unavailable. */
  }
  subs.forEach((f) => f());
}

export function track(name: EventName, props: Record<string, string> = {}) {
  if (getState().prefs.analyticsConsent !== true) return;
  const session = sessionId();
  const clean: Record<string, string> = { device: device() };
  for (const [key, value] of Object.entries(props)) {
    if (ALLOWED_PROPS.has(key) && typeof value === 'string' && value.length <= 40 && ENUM_VALUES[key]?.includes(value)) clean[key] = value;
  }
  if (name === 'landing_viewed') {
    clean.source = source();
    const campaign = new URLSearchParams(window.location.search).get('utm_campaign')?.toLowerCase() || '';
    clean.campaign = campaign === 'launch-post' ? 'launch_post' : campaign === 'case-study' ? 'case_study' : campaign ? 'other' : 'none';
    try {
      const thisSessionType = sessionStorage.getItem(`processmap.analytics.visitorType.${session}`);
      if (thisSessionType) clean.visitor_type = thisSessionType;
      else {
        const lastVisit = JSON.parse(localStorage.getItem(LAST_SESSION_KEY) || 'null') as { session?: string; at?: number } | null;
        clean.visitor_type = lastVisit?.at && lastVisit.at >= Date.now() - RETENTION_MS && lastVisit.session !== session ? 'returning' : 'new';
        sessionStorage.setItem(`processmap.analytics.visitorType.${session}`, clean.visitor_type);
        localStorage.setItem(LAST_SESSION_KEY, JSON.stringify({ session, at: Date.now() }));
      }
    } catch {
      clean.visitor_type = 'new';
    }
  }
  if (name === 'primary_action_clicked') {
    try {
      if (sessionStorage.getItem(FIRST_ACTION_KEY)) return;
      sessionStorage.setItem(FIRST_ACTION_KEY, '1');
    } catch {
      /* In memory event recording still works. */
    }
  }
  log.push({ name, at: Date.now(), session, props: clean });
  persist();
}

export function setAnalyticsConsent(accepted: boolean) {
  if (!accepted) {
    log.length = 0;
    try {
      localStorage.removeItem(EVENT_KEY);
      localStorage.removeItem(LAST_SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(FIRST_ACTION_KEY);
    } catch {
      /* Consent choice is still saved in app preferences. */
    }
    subs.forEach((f) => f());
  }
  setPrefs({ analyticsConsent: accepted });
  if (accepted) persist();
}

export const sessionEvents = () => log.slice();
export const onEvents = (f: () => void) => {
  subs.add(f);
  return () => { subs.delete(f); };
};
