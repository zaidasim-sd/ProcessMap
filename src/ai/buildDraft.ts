import { defaultSettings, edge, makeNode, makeProcess, uid } from '../engine/build';
import { autoLayout } from '../engine/layout';
import type { Draft } from '../../server/schema';
import type { Process, ProcessEdge, ProcessNode } from '../engine/types';

export function processFromDraft(draft:Draft,name='AI process draft'):Process {
  const nodes:ProcessNode[]=[];const edges:ProcessEdge[]=[];const idBy=new Map<string,string>();
  const departments=new Map<string,string>();
  const departmentId=(name:string|null)=>{if(!name)return null;const k=name.trim().toLocaleLowerCase();if(!departments.has(k))departments.set(k,uid('d'));return departments.get(k)!;};
  const start=makeNode(uid('n'),'start','Start',null,{e:null});nodes.push(start);
  const deptRates=new Map<string,number>();
  for(const s of draft.steps){const dept=departmentId(s.department);if(dept&&typeof s.hourlyRate==='number')deptRates.set(dept,s.hourlyRate);const node=makeNode(uid('n'),s.type,s.label,dept,{a:s.active.value,au:s.active.unit,w:s.waiting.value,wu:s.waiting.unit,e:s.employees??null,r:s.hourlyRate??null,role:s.owner||'' ,desc:s.description||'',sys:s.systems});node.ai={estimated:s.estimatedTime,source:s.sourceQuote||undefined,pending:true};nodes.push(node);idBy.set(s.id,node.id);}
  const actualDepartments=[...departments.entries()].map(([name,id])=>({id,name,hourlyRate:deptRates.get(id)??null}));
  const pushEdge=(a:string,b:string,label?:string)=>{if(!nodes.some(n=>n.id===a)||!nodes.some(n=>n.id===b)||a===b||edges.some(e=>e.source===a&&e.target===b))return;edges.push({...edge(a,b,label),id:uid('e')});};
  const explicit=draft.connections.filter(c=>idBy.has(c.sourceStepId)&&idBy.has(c.targetStepId));
  for(const c of explicit)pushEdge(idBy.get(c.sourceStepId)!,idBy.get(c.targetStepId)!,c.label||undefined);
  for(const d of draft.decisions){const decisionId=idBy.get(d.stepId);if(!decisionId)continue;for(const [target,label] of [[d.yesTargetId,d.yesLabel],[d.noTargetId,d.noLabel]] as const){if(target&&idBy.has(target))pushEdge(decisionId,idBy.get(target)!,label);else{const open=makeNode(uid('n'),'activity',`${label||'Open'} path`,null,{e:null});open.ai={estimated:false,pending:true};open.meta={openBranch:'true'};nodes.push(open);pushEdge(decisionId,open.id,label||undefined);}}}
  if(!edges.length&&draft.steps.length)pushEdge(start.id,idBy.get(draft.steps[0].id)!);
  else if(!edges.some(e=>e.source===start.id)){const targets=new Set(edges.map(e=>e.target));const first=draft.steps.find(s=>!targets.has(idBy.get(s.id)!));if(first)pushEdge(start.id,idBy.get(first.id)!);}
  const end=makeNode(uid('n'),'end','End',null,{e:null});nodes.push(end);
  const outgoing=new Set(edges.map(e=>e.source));const terminals=nodes.filter(n=>!['start','end','annotation'].includes(n.type)&&!n.meta?.openBranch&&!outgoing.has(n.id));for(const n of terminals)pushEdge(n.id,end.id);
  const p=makeProcess({name,nodes,edges,departments:actualDepartments,settings:defaultSettings(),visibility:'private',isDemo:false,aiDraft:{questions:draft.questions,createdAt:Date.now()}});
  return autoLayout(p);
}
