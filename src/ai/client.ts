import { z } from 'zod';
import { DraftSchema, ProposalSchema } from '../../server/schema';
import type { Process } from '../engine/types';
import type { ProposalKind } from '../engine/proposals';

const TOKEN='processmap.ai.visitor.v1';
import { TERMS_VERSION } from './terms';
export { TERMS_VERSION };
export function visitorToken(){let token=localStorage.getItem(TOKEN);if(!token){token=crypto.randomUUID()+crypto.randomUUID();localStorage.setItem(TOKEN,token);}return token;}
async function request<T>(path:string,body?:unknown):Promise<T>{const r=await fetch(path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});const json=await r.json();if(!r.ok)throw new Error(json.error||'Request failed.');return json as T;}
export async function registerConsent(){return request('/api/consent',{accepted:true,termsVersion:TERMS_VERSION,visitorToken:visitorToken()});}
export async function revokeConsent(){return request('/api/consent',{accepted:false,termsVersion:TERMS_VERSION,visitorToken:visitorToken()});}
export async function generateDraft(notes:string,workflow:string){return request<z.infer<typeof DraftSchema>>('/api/generate',{notes,workflow,termsVersion:TERMS_VERSION,visitorToken:visitorToken()}).then(x=>DraftSchema.parse(x));}
export async function suggestChanges(process:Process,requestText:string){return request<{proposals:ProposalKind[]}>('/api/suggest',{process,request:requestText,termsVersion:TERMS_VERSION,visitorToken:visitorToken()}).then(x=>ProposalSchema.parse(x));}
export async function getUsage(){return request<{freeUsed:number;freeLimit:number;estimatedCostUsd:number;estimatedMonthCostUsd:number;aiEnabled:boolean}>(`/api/usage?visitorToken=${encodeURIComponent(visitorToken())}`);}
