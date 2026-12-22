import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { z } from 'zod';
import { config, PRICES_PER_MILLION_USD } from './config';
import { DraftSchema, ProposalSchema } from './schema';

export interface ModelUsage { inputTokens:number; outputTokens:number; costUsd:number }
export interface Provider { generate<T>(prompt:string,schema:z.ZodType<T>,maxOutputTokens:number):Promise<{value:T;usage:ModelUsage}> }
export function providerJsonSchema(schema:z.ZodType<unknown>): Record<string,unknown> {
  if(schema===DraftSchema)return {type:'object',required:['steps','decisions','connections','questions'],properties:{
    steps:{type:'array',items:{type:'object',required:['id','type','label'],properties:{id:{type:'string'},type:{type:'string',enum:['activity','decision','approval','waiting','document','system','external']},label:{type:'string'},description:{type:'string'},owner:{type:'string'},department:{type:'string'},employees:{type:'number'},hourlyRate:{type:'number'},active:{type:'object',properties:{value:{type:'number'},unit:{type:'string',enum:['min','h','d']}}},waiting:{type:'object',properties:{value:{type:'number'},unit:{type:'string',enum:['min','h','d']}}},systems:{type:'array',items:{type:'string'}},sourceQuote:{type:'string'},estimatedTime:{type:'boolean'}}}},
    decisions:{type:'array',items:{type:'object',required:['stepId','yesLabel','noLabel'],properties:{stepId:{type:'string'},yesLabel:{type:'string'},noLabel:{type:'string'},yesTargetId:{type:'string'},noTargetId:{type:'string'}}}},
    connections:{type:'array',items:{type:'object',required:['sourceStepId','targetStepId'],properties:{sourceStepId:{type:'string'},targetStepId:{type:'string'},label:{type:'string'}}}},
    questions:{type:'array',items:{type:'string'}}}};
  if(schema===ProposalSchema)return {type:'object',required:['proposals'],properties:{proposals:{type:'array',items:{type:'object',required:['id','kind'],properties:{id:{type:'string'},kind:{type:'string',enum:['add_step','remove_step','update_step','set_time','set_owner','add_connection','remove_connection']},nodeId:{type:'string'},edgeId:{type:'string'},type:{type:'string',enum:['activity','decision','approval','waiting','document','system','external']},label:{type:'string'},description:{type:'string'},afterNodeId:{type:'string'},source:{type:'string'},target:{type:'string'},field:{type:'string',enum:['active','waiting']},value:{type:'number'},unit:{type:'string',enum:['min','h','d']},role:{type:'string'},department:{type:'string'},employees:{type:'number'},hourlyRate:{type:'number'},systems:{type:'array',items:{type:'string'}}}}}}};
  return z.toJSONSchema(schema) as Record<string,unknown>;
}
export function normalizeDraftOutput(value:unknown):unknown {
  if(!value||typeof value!=='object')return value;
  const draft=value as Record<string,unknown>;
  const duration=(d:unknown)=>{const x=d&&typeof d==='object'?d as Record<string,unknown>:{};return {value:typeof x.value==='number'?x.value:null,unit:x.unit==='h'||x.unit==='d'?x.unit:'min'};};
  return {...draft,steps:Array.isArray(draft.steps)?draft.steps.map((step)=>{const s=step as Record<string,unknown>;return {...s,description:typeof s.description==='string'?s.description:'',owner:typeof s.owner==='string'?s.owner:null,department:typeof s.department==='string'?s.department:null,employees:typeof s.employees==='number'?s.employees:null,hourlyRate:typeof s.hourlyRate==='number'?s.hourlyRate:null,active:duration(s.active),waiting:duration(s.waiting),systems:Array.isArray(s.systems)?s.systems:[],sourceQuote:typeof s.sourceQuote==='string'?s.sourceQuote:'',estimatedTime:s.estimatedTime===true};}):[],decisions:Array.isArray(draft.decisions)?draft.decisions.map((item)=>{const x=item as Record<string,unknown>;return {...x,yesTargetId:typeof x.yesTargetId==='string'?x.yesTargetId:null,noTargetId:typeof x.noTargetId==='string'?x.noTargetId:null};}):[],connections:Array.isArray(draft.connections)?draft.connections.map((item)=>{const x=item as Record<string,unknown>;return {...x,label:typeof x.label==='string'?x.label:null};}):[],questions:Array.isArray(draft.questions)?draft.questions:[]};
}
export class GeminiProvider implements Provider {
  private ai:GoogleGenAI;
  constructor(key=config.apiKey,private model=config.model) { if(!key) throw new Error('AI is not configured. Set GEMINI_API_KEY on the server.'); this.ai=new GoogleGenAI({apiKey:key,httpOptions:{timeout:45000,retryOptions:{attempts:1}}}); }
  async generate<T>(prompt:string,schema:z.ZodType<T>,maxOutputTokens:number) {
    const response=await this.ai.models.generateContent({ model:this.model, contents:prompt, config:{ responseMimeType:'application/json', responseJsonSchema:providerJsonSchema(schema), maxOutputTokens, thinkingConfig:{thinkingLevel:ThinkingLevel.LOW} } });
    const raw=JSON.parse(response.text||'');
    const value=schema.parse((schema as unknown)===DraftSchema?normalizeDraftOutput(raw):raw);
    const usage=response.usageMetadata; const inputTokens=usage?.promptTokenCount||0; const outputTokens=(usage?.candidatesTokenCount||0)+(usage?.thoughtsTokenCount||0);
    const price=PRICES_PER_MILLION_USD[this.model]; if(!price) throw new Error(`No token prices are configured for ${this.model}`);
    return { value, usage:{inputTokens,outputTokens,costUsd:(inputTokens*price.input+outputTokens*price.output)/1_000_000} };
  }
}
