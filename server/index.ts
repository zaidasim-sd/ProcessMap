import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { mkdir, readFile, appendFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { aiEnabled, config, TERMS_VERSION } from './config';
import { chunkTranscript, mergeDrafts } from './chunking';
import { checkLimits, DEFAULT_LIMITS, hashIp, requireConsent, type UsageRow } from './limits';
import { DraftSchema, ProposalSchema, validateDraft } from './schema';
import { GeminiProvider, type Provider } from './provider';
import { promptFiles } from './promptPack';

const consentPath=()=>resolve(config.dataDir,'consents.json'); const usagePath=()=>resolve(config.dataDir,'usage.jsonl');
const maxBody=100_000; const ipCounts=new Map<string,number>(); let lock=Promise.resolve();
async function exclusive<T>(fn:()=>Promise<T>):Promise<T>{let release!:()=>void;const previous=lock;lock=new Promise<void>(r=>release=r);await previous;try{return await fn();}finally{release();}}
async function readConsents():Promise<Record<string,{termsVersion:string;at:string}>> { try{return JSON.parse(await readFile(consentPath(),'utf8'));}catch{return {};} }
async function readUsage():Promise<UsageRow[]> { try{return (await readFile(usagePath(),'utf8')).split('\n').filter(Boolean).map(x=>JSON.parse(x));}catch{return [];} }
async function saveConsent(token:string,version:string) { await exclusive(async()=>{await mkdir(dirname(consentPath()),{recursive:true});const all=await readConsents();all[token]={termsVersion:version,at:new Date().toISOString()};await writeFile(consentPath(),JSON.stringify(all));}); }
async function removeConsent(token:string) { await exclusive(async()=>{const all=await readConsents();delete all[token];await mkdir(dirname(consentPath()),{recursive:true});await writeFile(consentPath(),JSON.stringify(all));}); }
async function pruneRecords(){await exclusive(async()=>{const consents=await readConsents();const consentCutoff=Date.now()-config.consentRetentionDays*86400000;const retained=Object.fromEntries(Object.entries(consents).filter(([,v])=>Date.parse(v.at)>=consentCutoff));if(Object.keys(retained).length!==Object.keys(consents).length){await mkdir(dirname(consentPath()),{recursive:true});await writeFile(consentPath(),JSON.stringify(retained));}const rows=await readUsage();const usageCutoff=Date.now()-config.usageRetentionDays*86400000;const recent=rows.filter(row=>Date.parse(row.at)>=usageCutoff);if(recent.length!==rows.length){await mkdir(dirname(usagePath()),{recursive:true});await writeFile(usagePath(),recent.map(row=>JSON.stringify(row)).join('\n')+(recent.length?'\n':''));}});}
const send=(res:ServerResponse,status:number,data:unknown)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data));};
async function body(req:IncomingMessage):Promise<any> { let text=''; for await(const part of req){text+=part.toString();if(text.length>maxBody) throw Object.assign(new Error('Request is too large.'),{status:413});} return JSON.parse(text||'{}'); }
function visitor(x:any) { if(typeof x.visitorToken!=='string'||x.visitorToken.length<20||x.visitorToken.length>100) throw Object.assign(new Error('A valid anonymous browser token is required.'),{status:400}); return x.visitorToken; }
async function handler(req:IncomingMessage,res:ServerResponse,provided?:Provider) {
 try {
  const url=new URL(req.url||'/',`http://${req.headers.host||'localhost'}`);
  if(req.method==='POST'&&url.pathname==='/api/consent'){const x=await body(req);const token=visitor(x);if(x.termsVersion!==TERMS_VERSION)throw Object.assign(new Error('Current confidentiality acceptance is required.'),{status:403});if(x.accepted===true)await saveConsent(token,x.termsVersion);else if(x.accepted===false)await removeConsent(token);else throw Object.assign(new Error('Current confidentiality acceptance is required.'),{status:403});return send(res,200,{ok:true,termsVersion:TERMS_VERSION,revoked:x.accepted===false});}
  if(req.method==='GET'&&url.pathname==='/api/usage'){const token=url.searchParams.get('visitorToken')||'';if(token.length<20||token.length>100)return send(res,400,{error:'A valid anonymous browser token is required.'});const rows=await readUsage();const own=rows.filter(r=>r.visitorToken===token);const month=new Date().toISOString().slice(0,7);return send(res,200,{freeUsed:own.length,freeLimit:DEFAULT_LIMITS.freeRequests,estimatedCostUsd:own.reduce((sum,row)=>sum+row.costUsd,0),estimatedMonthCostUsd:own.filter(row=>row.at.slice(0,7)===month).reduce((sum,row)=>sum+row.costUsd,0),termsVersion:TERMS_VERSION,aiEnabled:aiEnabled()});}
  if(req.method!=='POST'||!['/api/generate','/api/suggest'].includes(url.pathname))return send(res,404,{error:'Not found.'});
  const x=await body(req);const token=visitor(x);const consents=await readConsents();requireConsent(consents[token]?.termsVersion===TERMS_VERSION,x.termsVersion);
  if(!provided&&!aiEnabled())return send(res,503,{error:'AI is not enabled. Configure active Gemini billing, or enable the local free tier test for Gemini 3.5 Flash-Lite.'});
  const input=typeof x.notes==='string'?x.notes:JSON.stringify(x.process||{});if(input.length>DEFAULT_LIMITS.maxInputChars)throw Object.assign(new Error('Input is too long. Split it into shorter notes.'),{status:413});
  const forwarded=req.headers['x-forwarded-for']?.toString().split(',')[0];const rawIp=(config.trustProxy&&forwarded?forwarded:req.socket.remoteAddress)||'unknown';const ipHash=hashIp(rawIp,config.hashSecret);const day=new Date().toISOString().slice(0,10);for(const key of ipCounts.keys())if(!key.startsWith(day+':'))ipCounts.delete(key);const ipKey=`${day}:${ipHash}`;
  const limits={...DEFAULT_LIMITS,monthlyBudgetUsd:config.monthlyBudgetUsd};const reason=checkLimits(await readUsage(),token,ipCounts.get(ipKey)||0,new Date(),limits);if(reason)throw Object.assign(new Error(reason),{status:429});
  const provider=provided||new GeminiProvider();let usage={inputTokens:0,outputTokens:0,costUsd:0};const call=async<T>(prompt:string,schema:z.ZodType<T>)=>{const result=await provider.generate(prompt,schema,limits.maxOutputTokens);usage.inputTokens+=result.usage.inputTokens;usage.outputTokens+=result.usage.outputTokens;usage.costUsd+=result.usage.costUsd;return result.value;};
  let result:any;
  if(url.pathname==='/api/generate') {
   if(typeof x.notes!=='string'||!x.notes.trim())throw Object.assign(new Error('Add notes before asking AI.'),{status:400});
   const workflow=promptFiles[x.workflow]?x.workflow:'purchasing';const chunks=chunkTranscript(x.notes,10000);
   if(chunks.length>1){const parts=[];for(const chunk of chunks)parts.push(await call(`${promptFiles[workflow]}\n\nExtract from this transcript section. Preserve short exact quotes.\n\n${chunk}`,DraftSchema));result=DraftSchema.parse(mergeDrafts(parts));if(result.steps.length)result=await call(`${promptFiles[workflow]}\n\nValidate and simplify this extracted draft. Correct invalid links and remove duplication. Use only the source text included in the draft.\n\n${JSON.stringify(result)}`,DraftSchema);}
   else result=await call(`${promptFiles[workflow]}\n\nConvert these notes into a complete, accurate process draft. Preserve all distinct steps, decisions, branches, approvals, step inputs/details in description, and explicitly stated employees/headcount and hourlyRate (leave null if not stated).\n\n${x.notes}`,DraftSchema);
   result=validateDraft(DraftSchema.parse(result)).draft;
  } else {
   if(typeof x.request!=='string'||!x.process)throw Object.assign(new Error('A process and a short improvement request are required.'),{status:400});
   result=await call(`Suggest safe, small changes to this process. Use only its facts. Include step inputs, documents, criteria, employees, or hourlyRate when requested or stated. Return proposal objects only. User request: ${x.request}\nProcess: ${JSON.stringify(x.process)}`,ProposalSchema);
  }
  await exclusive(async()=>{const fresh=await readUsage();const cap=checkLimits(fresh,token,ipCounts.get(ipKey)||0,new Date(),limits);if(cap)throw Object.assign(new Error(cap),{status:429});const row:UsageRow={...usage,at:new Date().toISOString(),visitorToken:token,termsVersion:TERMS_VERSION};await mkdir(dirname(usagePath()),{recursive:true});await appendFile(usagePath(),JSON.stringify(row)+'\n');ipCounts.set(ipKey,(ipCounts.get(ipKey)||0)+1);});
  return send(res,200,result);
 }catch(error:any){return send(res,error.status||400,{error:error.message||'The AI request failed.'});}
}
export function createApiServer(provider?:Provider){const server=createServer((req,res)=>void handler(req,res,provider));void pruneRecords();const timer=setInterval(()=>void pruneRecords(),6*60*60*1000);timer.unref();server.on('close',()=>clearInterval(timer));return server;}
if(process.argv[1] && resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))createApiServer().listen(config.port,()=>console.log(`ProcessMap API listening on ${config.port}`));
