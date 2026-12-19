import type { FinanceInputs } from './types';

export interface FinanceCalcInput {
  oneTime: number; // total one-time investment
  realizableMonthlySavings: number;
  otherMonthlyBenefits: number;
  recurringMonthly: number;
}

export interface FinanceResult {
  netMonthly: number;
  paybackMonths: number | null; // null = not achieved
  firstYearNet: number;
  roiPct: number | null; // null = undefined (zero investment)
}

/** Deterministic, simple first-year economics. Assumes immediate full implementation. */
export function financeCalc(i: FinanceCalcInput): FinanceResult {
  const netMonthly = i.realizableMonthlySavings + i.otherMonthlyBenefits - i.recurringMonthly;
  const paybackMonths = netMonthly > 0 ? i.oneTime / netMonthly : null;
  const firstYearNet = netMonthly * 12 - i.oneTime;
  const roiPct = i.oneTime > 0 ? (firstYearNet / i.oneTime) * 100 : null;
  return { netMonthly, paybackMonths, firstYearNet, roiPct };
}

export const sumNullable = (xs: (number | null | undefined)[]) => xs.reduce<number>((s, x) => s + (x ?? 0), 0);

export function oneTimeOf(f: FinanceInputs) {
  return sumNullable([f.implementation, f.development, f.integration, f.training, f.migration]);
}
export function recurringOf(f: FinanceInputs) {
  return sumNullable([f.software, f.hosting, f.maintenance, f.otherRecurring]);
}

/** Percentage change with a guard against a zero baseline. */
export function pctChange(base: number | null, next: number | null): number | null {
  if (base === null || next === null) return null;
  if (base === 0) return null;
  return ((next - base) / Math.abs(base)) * 100;
}

export const emptyFinance = (): FinanceInputs => ({
  implementation: null,
  development: null,
  integration: null,
  training: null,
  migration: null,
  software: null,
  hosting: null,
  maintenance: null,
  otherRecurring: null,
  otherBenefits: null,
  volume: null,
  realization: null,
});
