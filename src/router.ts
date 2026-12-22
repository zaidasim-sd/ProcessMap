import { useEffect, useState } from 'react';

export type View =
  | 'home'
  | 'start'
  | 'templates'
  | 'processes'
  | 'shared'
  | 'preferences'
  | 'plans'
  | 'enquiry'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'contact'
  | 'feedback'
  | 'thank-you'
  | 'map'
  | 'analysis'
  | 'compare'
  | 'document'
  | 'report'
  | 'notfound';

export const PROCESS_VIEWS: View[] = ['map', 'analysis', 'compare', 'document', 'report'];
const ALL: View[] = ['home', 'start', 'templates', 'processes', 'shared', 'preferences', 'plans', 'enquiry', 'about', 'privacy', 'terms', 'contact', 'feedback', 'thank-you', ...PROCESS_VIEWS];

export interface Route {
  view: View;
  id?: string;
}

export function parse(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (!h) return { view: 'home' };
  for (const v of PROCESS_VIEWS) if (h.startsWith(v + '-')) return { view: v, id: h.slice(v.length + 1) };
  if (h.startsWith('enquiry-')) return { view: 'enquiry', id: h.slice(8) };
  if ((ALL as string[]).includes(h)) return { view: h as View };
  return { view: 'notfound' };
}

export function nav(view: View, id?: string) {
  const h = id ? `${view}-${id}` : view === 'home' ? '' : view;
  if (location.hash.replace(/^#/, '') === h) return;
  if (h) location.hash = h;
  else history.pushState(null, '', location.pathname + location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  window.scrollTo(0, 0);
}

export function useRoute(): Route {
  const [r, setR] = useState(() => parse(location.hash));
  useEffect(() => {
    const f = () => setR(parse(location.hash));
    window.addEventListener('hashchange', f);
    window.addEventListener('popstate', f);
    return () => {
      window.removeEventListener('hashchange', f);
      window.removeEventListener('popstate', f);
    };
  }, []);
  return r;
}
