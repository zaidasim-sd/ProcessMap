import { useEffect, useMemo, useState } from 'react';
import type { Process } from '../engine/types';
import { calculate } from '../engine/calc';
import { applyProposals, type ProposalKind } from '../engine/proposals';
import { fmtDuration, fmtMoney } from '../engine/units';
import { checkpoint, updateProcess } from '../store';
import { track } from '../analytics';
import { suggestChanges } from './client';
import { ConsentGate } from './ConsentGate';
import { setPending } from './pending';
import { useStore } from '../store';
import { TERMS_VERSION } from './terms';

function metrics(p:Process){const r=calculate(p);return `Time ${r.expected?fmtDuration(r.expected.elapsed,p.settings.workingHoursPerDay):'incomplete'}  Cost ${r.costComplete&&r.expected?fmtMoney(r.expected.labourCost+r.expected.otherCost,p.settings):'incomplete'}`;}
export function AIPanel({process,initial=[]}:{process:Process;initial?:ProposalKind[]}){
 const aiAccepted=useStore(s=>s.prefs.aiConsent?.accepted===true&&s.prefs.aiConsent?.termsVersion===TERMS_VERSION);
 const [notes,setNotes]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [items,setItems]=useState<ProposalKind[]>(initial);const [rejected,setRejected]=useState<string[]>([]);
 useEffect(()=>{if(initial.length)setItems(initial);},[initial]);
 const result=useMemo(()=>applyProposals(process,items),[process,items]);
 async function ask(){setError('');setBusy(true);track('ai_request_started',{request_kind:'suggest'});try{const x=await suggestChanges(process,notes);setItems(x.proposals);setPending(process.id,x.proposals);setRejected([]);track('ai_request_completed',{request_kind:'suggest'});}catch(e){setError(e instanceof Error?e.message:'Could not get suggestions.');}finally{setBusy(false);}}
 function accept(selected:ProposalKind[]){const applied=applyProposals(process,selected);if(!applied.accepted.length)return;checkpoint(process.id);updateProcess(process.id,()=>applied.process,{history:false});const ids=new Set(applied.accepted.map(x=>x.proposal.id));const remaining=items.filter(x=>!ids.has(x.id));setItems(remaining);setPending(process.id,remaining);}
 function reject(id:string){setRejected([...rejected,id]);const remaining=items.filter(x=>x.id!==id);setItems(remaining);setPending(process.id,remaining);}
 return <div className="ai-panel"><h3>Ask AI</h3><p className="muted">Ask for a small change. Review each suggestion before it changes your map.</p><label className="field"><span>What would you like to improve?</span><textarea value={notes} rows={3} onChange={e=>setNotes(e.target.value)} placeholder="For example: reduce repeated data entry"/></label><ConsentGate/><button className="btn primary sm" disabled={busy||!notes.trim()||!aiAccepted} onClick={()=>void ask()}>{busy?'Thinking…':'Suggest changes'}</button>{error&&<p className="notice amber">{error}</p>}{items.length>0&&<section className="proposal-list"><h4>Review suggestions</h4><p className="fine">Before: {metrics(process)}<br/>After all accepted: {metrics(result.process)}</p>{result.rejected.map(r=><p className="notice amber" key={r.proposal.id}>{r.reason}</p>)}{items.map(item=>{const nodeName=(id?:string)=>process.nodes.find(n=>n.id===id)?.label||id||'step';const summary=item.kind==='update_step'?[nodeName(item.nodeId),item.label?`→ ${item.label}`:'',item.description?`(${item.description})`:''].filter(Boolean).join(' '):item.kind==='add_step'?[item.label,item.description?`(${item.description})`:''].filter(Boolean).join(' '):item.kind==='set_time'?`${nodeName(item.nodeId)}: ${item.field} = ${item.value??'unknown'} ${item.unit}`:item.kind==='set_owner'?`${nodeName(item.nodeId)}: ${[item.role,item.department].filter(Boolean).join(' · ')||'unassigned'}`:item.kind==='remove_step'?nodeName(item.nodeId):item.kind==='add_connection'?`${nodeName(item.source)} → ${nodeName(item.target)}${item.label?` (${item.label})`:''}`:item.edgeId;return <article className="proposal" key={item.id}><p><strong>{item.kind.replaceAll('_',' ')}</strong> {summary}</p><p className="fine">If accepted: {metrics(applyProposals(process,[item]).process)}</p><div className="row gap8"><button className="btn sm" onClick={()=>accept([item])}>Accept</button><button className="btn ghost sm" onClick={()=>reject(item.id)}>Reject</button></div></article>;})}<button className="btn primary sm" disabled={!result.accepted.length} onClick={()=>accept(items)}>Accept all valid suggestions</button></section>}</div>;
}
