import { createHash } from 'node:crypto';
import { config } from './config';
import { TERMS_VERSION } from './config';

export interface UsageRow { inputTokens:number; outputTokens:number; costUsd:number; at:string; visitorToken:string; termsVersion:string }
export interface Limits { freeRequests:number; dailyVisitor:number; dailyIp:number; monthlyBudgetUsd:number; maxInputChars:number; maxOutputTokens:number }
export const DEFAULT_LIMITS: Limits = { freeRequests:config.freeRequests, dailyVisitor:config.dailyVisitorLimit, dailyIp:config.dailyIpLimit, monthlyBudgetUsd:config.monthlyBudgetUsd, maxInputChars:config.maxInputChars, maxOutputTokens:config.maxOutputTokens };
export function hashIp(ip:string, secret:string) { return createHash('sha256').update(`${secret}:${ip}`).digest('hex'); }
export function checkLimits(rows:UsageRow[], visitorToken:string, dailyIpCount=0, now=new Date(), limits=DEFAULT_LIMITS): string | null {
  const month=now.toISOString().slice(0,7), day=now.toISOString().slice(0,10);
  const monthly=rows.filter(r=>r.at.slice(0,7)===month).reduce((s,r)=>s+r.costUsd,0);
  if(monthly>=limits.monthlyBudgetUsd) return 'The monthly AI budget has been reached. AI requests are paused until the next month.';
  const today=rows.filter(r=>r.at.slice(0,10)===day);
  if(today.filter(r=>r.visitorToken===visitorToken).length>=limits.dailyVisitor) return 'This visitor has reached the daily AI request limit.';
  if(dailyIpCount>=limits.dailyIp) return 'This network has reached the daily AI request limit.';
  if(rows.filter(r=>r.visitorToken===visitorToken).length>=limits.freeRequests) return 'The five free AI requests have been used.';
  return null;
}
export function requireConsent(accepted:boolean, termsVersion:string, current=TERMS_VERSION) {
  if(!accepted || termsVersion!==current) throw Object.assign(new Error('Accept the current confidentiality and AI processing terms before submitting.'),{status:403});
}
