import './env';
import { randomUUID } from 'node:crypto';
import { TERMS_VERSION } from '../src/ai/terms';

export { TERMS_VERSION };
export const MODELS = { default: 'gemini-3.5-flash-lite', alternate: 'gemini-3.5-flash' };
export const PRICES_PER_MILLION_USD: Record<string,{ input:number; output:number }> = {
  'gemini-3.1-flash-lite': { input:0.25, output:1.50 },
  'gemini-3.5-flash-lite': { input:0.30, output:2.50 },
  'gemini-3.5-flash': { input:0.50, output:3.00 },
  'gemini-3.8-flash': { input:0.75, output:3.75 },
};
export const config = {
  model: process.env.GEMINI_MODEL || MODELS.default,
  apiKey: process.env.GEMINI_API_KEY || '',
  billingConfirmed: process.env.GEMINI_BILLING_CONFIRMED === 'true',
  allowFreeTierTest: process.env.GEMINI_ALLOW_FREE_TIER_TEST === 'true' && process.env.NODE_ENV !== 'production',
  port: Number(process.env.PORT || 8787),
  monthlyBudgetUsd: Number(process.env.AI_MONTHLY_BUDGET_USD || 25),
  dataDir: process.env.AI_DATA_DIR || 'server/data',
  usageRetentionDays: Number(process.env.AI_USAGE_RETENTION_DAYS || 90),
  consentRetentionDays: Number(process.env.AI_CONSENT_RETENTION_DAYS || 365),
  trustProxy: process.env.AI_TRUST_PROXY === 'true',
  hashSecret: process.env.AI_HASH_SECRET || randomUUID(),
  freeRequests: Number(process.env.AI_FREE_REQUESTS || 5),
  dailyVisitorLimit: Number(process.env.AI_DAILY_VISITOR_LIMIT || 20),
  dailyIpLimit: Number(process.env.AI_DAILY_IP_LIMIT || 80),
  maxInputChars: Number(process.env.AI_MAX_INPUT_CHARS || 60000),
  maxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS || 6000),
};
export function aiEnabled() {
  const freeModel = config.model === 'gemini-3.5-flash-lite' || config.model === 'gemini-3.8-flash';
  return !!config.apiKey && (config.billingConfirmed || (config.allowFreeTierTest && freeModel));
}
