export function chunkTranscript(text:string,maxChars=10000):string[] {
  const cleaned=text.trim(); if(!cleaned) return [];
  const chunks:string[]=[]; let rest=cleaned;
  while(rest.length>maxChars) {
    let cut=Math.max(rest.lastIndexOf('\n',maxChars),rest.lastIndexOf('. ',maxChars),rest.lastIndexOf('۔',maxChars));
    if(cut<maxChars*0.55) cut=maxChars; else cut++;
    chunks.push(rest.slice(0,cut).trim()); rest=rest.slice(cut).trim();
  }
  if(rest) chunks.push(rest); return chunks;
}
export function mergeDrafts(drafts:any[]) {
  const steps:any[]=[];const byKey=new Map<string,any>();const connections:any[]=[];const decisions:any[]=[];const questions:string[]=[];const usedIds=new Set<string>();let sequence=0;
  for(const draft of drafts) {
    const remap=new Map<string,string>();
    for(const s of draft.steps||[]) {
      const key=String(s.label||'').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
      const old=byKey.get(key);
      if(old){remap.set(s.id,old.id);if(!old.sourceQuote&&s.sourceQuote)old.sourceQuote=s.sourceQuote;}
      else{let id=String(s.id);while(usedIds.has(id))id=`${s.id}_${++sequence}`;const step={...s,id};byKey.set(key,step);usedIds.add(id);steps.push(step);remap.set(s.id,id);}
    }
    for(const c of draft.connections||[])connections.push({...c,sourceStepId:remap.get(c.sourceStepId)||c.sourceStepId,targetStepId:remap.get(c.targetStepId)||c.targetStepId});
    for(const d of draft.decisions||[])decisions.push({...d,stepId:remap.get(d.stepId)||d.stepId,yesTargetId:d.yesTargetId?remap.get(d.yesTargetId)||d.yesTargetId:null,noTargetId:d.noTargetId?remap.get(d.noTargetId)||d.noTargetId:null});
    questions.push(...(draft.questions||[]));
  }
  const kept=steps.slice(0,12);const ids=new Set(kept.map(s=>s.id));const seenConnections=new Set<string>();
  const mergedConnections=connections.filter(c=>{if(!ids.has(c.sourceStepId)||!ids.has(c.targetStepId))return false;const key=`${c.sourceStepId}>${c.targetStepId}`;if(seenConnections.has(key))return false;seenConnections.add(key);return true;});
  const seenDecisions=new Set<string>();const mergedDecisions=decisions.filter(d=>{if(!ids.has(d.stepId)||seenDecisions.has(d.stepId))return false;seenDecisions.add(d.stepId);if(d.yesTargetId&&!ids.has(d.yesTargetId))d.yesTargetId=null;if(d.noTargetId&&!ids.has(d.noTargetId))d.noTargetId=null;return true;});
  return {steps:kept,connections:mergedConnections,decisions:mergedDecisions,questions:[...new Set(questions)].slice(0,3)};
}
