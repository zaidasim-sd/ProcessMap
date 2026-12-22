import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { config, TERMS_VERSION } from './config';
import { createApiServer } from './index';
import type { Provider } from './provider';
let folder='';let server:ReturnType<typeof createApiServer>|undefined;const original=config.dataDir;
async function start(provider:Provider){folder=await mkdtemp(join(tmpdir(),'processmap-ai-'));config.dataDir=folder;server=createApiServer(provider);await new Promise<void>(r=>server!.listen(0,'127.0.0.1',()=>r()));const address=server.address() as AddressInfo;return `http://127.0.0.1:${address.port}`;}
const fake:Provider={async generate<T>(){return {value:{steps:[],decisions:[],connections:[],questions:[]} as T,usage:{inputTokens:21,outputTokens:9,costUsd:0.000019}};}};
afterEach(async()=>{if(server)await new Promise<void>(r=>server!.close(()=>r()));server=undefined;if(folder)await rm(folder,{recursive:true,force:true});folder='';config.dataDir=original;});
describe('API consent gate and content free usage records',()=>{
 it('rejects an AI submission until the current terms are recorded',async()=>{const base=await start(fake);const visitorToken='visitor-token-0123456789012345';const response=await fetch(`${base}/api/generate`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({notes:'A request is reviewed',workflow:'purchasing',visitorToken,termsVersion:TERMS_VERSION})});expect(response.status).toBe(403);expect((await response.json()).error).toContain('Accept the current');});
 it('records content free metadata and exposes this visitor usage totals',async()=>{const base=await start(fake);const visitorToken='visitor-token-0123456789012345';await fetch(`${base}/api/consent`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({accepted:true,visitorToken,termsVersion:TERMS_VERSION})});const notes='PRIVATE NOTE THAT MUST NOT BE LOGGED';const response=await fetch(`${base}/api/generate`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({notes,workflow:'purchasing',visitorToken,termsVersion:TERMS_VERSION})});expect(response.status).toBe(200);const line=await readFile(join(folder,'usage.jsonl'),'utf8');expect(line).not.toContain(notes);expect(line).not.toContain('steps');expect(Object.keys(JSON.parse(line)).sort()).toEqual(['at','costUsd','inputTokens','outputTokens','termsVersion','visitorToken']);const usage=await fetch(`${base}/api/usage?visitorToken=${visitorToken}`).then(r=>r.json());expect(usage.freeUsed).toBe(1);expect(usage.estimatedCostUsd).toBeCloseTo(0.000019);expect(usage.estimatedMonthCostUsd).toBeCloseTo(0.000019);});
});
