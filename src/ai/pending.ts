import type { ProposalKind } from '../engine/proposals';
const pending=new Map<string,ProposalKind[]>();
export const setPending=(id:string,p:ProposalKind[])=>{pending.set(id,p);window.dispatchEvent(new CustomEvent('processmap-ai-proposals',{detail:{id,proposals:p}}));};
export const takePending=(id:string)=>{const p=pending.get(id)||[];pending.delete(id);return p;};
