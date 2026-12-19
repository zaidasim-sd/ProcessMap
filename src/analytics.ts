/*
 * Product analytics event layer (prototype).
 * Designed as a reusable Vision71 component: a typed event catalogue and a strict
 * property allow-list so that process names, node text, financial assumptions or any
 * other business content can never be attached to an event.
 * In this prototype events are kept in memory in this browser only. Nothing is transmitted.
 */
import { getState } from './store';

export const EVENT_CATALOGUE = {
  acquisition: ['landing_viewed'],
  engagement: [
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
  ],
  conversion: ['registration_started', 'registration_completed', 'first_process_saved', 'trial_requested', 'enquiry_submitted', 'customization_requested', 'institutional_demo_requested'],
} as const;

export type EventName = (typeof EVENT_CATALOGUE)[keyof typeof EVENT_CATALOGUE][number];

/** Only these property keys may be recorded. Values must be short enumerations. */
const ALLOWED_PROPS = new Set(['template_id', 'node_type', 'export_format', 'device', 'view', 'enquiry_type']);

export interface AnalyticsEvent {
  name: EventName;
  at: number;
  session: string;
  props: Record<string, string>;
}

const session = Math.random().toString(36).slice(2, 10); // random per page load, not stored, not a fingerprint
const log: AnalyticsEvent[] = [];
const subs = new Set<() => void>();

export const device = () => (window.innerWidth < 760 ? 'mobile' : window.innerWidth < 1100 ? 'tablet' : 'desktop');

export function track(name: EventName, props: Record<string, string> = {}) {
  if (getState().prefs.analyticsConsent === false) return;
  const clean: Record<string, string> = { device: device() };
  for (const [k, v] of Object.entries(props)) if (ALLOWED_PROPS.has(k) && typeof v === 'string' && v.length <= 40) clean[k] = v;
  log.push({ name, at: Date.now(), session, props: clean });
  if (log.length > 500) log.shift();
  subs.forEach((f) => f());
}

export const sessionEvents = () => log.slice();
export const onEvents = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
