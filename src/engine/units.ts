import type { Duration, ProcessSettings } from './types';

/** Convert a duration to minutes. Returns null for unknown values. */
export function toMinutes(d: Duration | undefined | null, hoursPerDay: number): number | null {
  if (!d || d.value === null || d.value === undefined || Number.isNaN(d.value)) return null;
  switch (d.unit) {
    case 'min':
      return d.value;
    case 'h':
      return d.value * 60;
    case 'd':
      return d.value * hoursPerDay * 60;
  }
}

export const dur = (value: number | null, unit: Duration['unit'] = 'min'): Duration => ({ value, unit });

/** Round to a sensible number of significant places to avoid false precision. */
function r1(n: number) {
  return Math.round(n * 10) / 10;
}

export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
  return n === 1 ? singular : pluralForm;
}

export function fmtDuration(min: number | null | undefined, hoursPerDay = 8): string {
  if (min === null || min === undefined || Number.isNaN(min)) return '—';
  if (min === 0) return '0 min';
  if (min < 60) return `${Math.round(min)} min`;
  const h = min / 60;
  if (h < hoursPerDay) return `${r1(h)} h`;
  const d = r1(h / hoursPerDay);
  return `${d} ${plural(d, 'business day')}`;
}

export function fmtDurationShort(min: number | null | undefined, hoursPerDay = 8): string {
  if (min === null || min === undefined || Number.isNaN(min)) return '—';
  if (min < 60) return `${Math.round(min)}m`;
  const h = min / 60;
  if (h < hoursPerDay) return `${r1(h)}h`;
  return `${r1(h / hoursPerDay)}d`;
}

export function fmtHours(h: number | null | undefined): string {
  if (h === null || h === undefined || Number.isNaN(h)) return '—';
  if (h < 10) return `${r1(h)} h`;
  return `${Math.round(h).toLocaleString('en-US')} h`;
}

export const CURRENCIES = ['USD', 'PKR', 'AED', 'SAR', 'EUR', 'GBP', 'CUSTOM'] as const;

export function fmtMoney(v: number | null | undefined, s: Pick<ProcessSettings, 'currency' | 'customCurrencySymbol'>, forceDigits?: number): string {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const big = Math.abs(v) >= 1000;
  const digits = forceDigits !== undefined ? forceDigits : big ? 0 : 2;
  if (s.currency === 'CUSTOM') {
    const sym = s.customCurrencySymbol || '¤';
    return `${v < 0 ? '−' : ''}${sym} ${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: s.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(v);
  } catch {
    return `${s.currency} ${v.toFixed(digits)}`;
  }
}

export function fmtPct(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${v.toFixed(digits)}%`;
}

export function fmtNum(v: number | null | undefined, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return v.toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

/** Round money to cents for presentation and comparisons. */
export const cents = (n: number) => Math.round(n * 100) / 100;
