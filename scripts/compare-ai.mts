import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DraftSchema } from '../server/schema';
import { GeminiProvider } from '../server/provider';
import { promptFiles } from '../server/promptPack';
import { config } from '../server/config';

const long='The employee submits a purchase request using a form. The department manager reviews the request and asks for corrections when information is missing. Procurement gathers quotations from suppliers and prepares a comparison. Finance checks whether the budget is available. Management approves or rejects the purchase. When it is approved, procurement creates a purchase order and sends it to the supplier. The supplier confirms receipt. If the request is rejected, the employee is notified. The current notes do not specify exact times, costs or volumes. '.repeat(8);
const samples=[
 ['short','A customer emails an order. Staff check payment, pack the items, and send them.'],
 ['short','Request comes in. Manager checks it. If okay, send it to finance.'],
 ['short','Supplier quote arrives, buyer checks price, manager approves, order is placed.'],
 ['short','New employee signs offer. HR creates account. Manager gives orientation.'],
 ['short','A developer opens a code change. A reviewer approves it, then the team deploys it.'],
 ['incomplete','When request is complete it goes to procurement. Sometimes it comes back.'],
 ['incomplete','Finance approves the invoice, then it is paid. Not sure who checks the amount.'],
 ['incomplete','A return is requested. The team decides what happens next.'],
 ['incomplete','Someone sends the form to a manager. If they are away it waits.'],
 ['incomplete','Release is reviewed and then deployed, but the notes do not say which tests run.'],
 ['long',long],['long',long+' A missing quotation is requested again. The process returns to procurement before approval.'],['long',long+' The supplier may ask for clarification and the buyer updates the comparison.'],['long',long+' Finance checks the budget before management approval. Rejected requests are closed.'],['long',long+' The employee receives a message after the order is sent.'],
 ['urdu_english','Customer order receive hota hai, staff payment check karte hain, phir item dispatch hota hai.'],
 ['urdu_english','Manager approve kare to finance payment process karti hai. Agar approve nahi ho to requester ko inform karte hain.'],
 ['urdu_english','New employee form submit karta hai, HR documents check karti hai, missing hon to wapas bhejti hai.'],
 ['urdu_english','Supplier quotation aati hai. Buyer comparison banata hai aur manager se approval leta hai.'],
 ['urdu_english','User ticket bhejta hai, support issue check karti hai. Resolve na ho to engineering ko forward hota hai.'],
] as const;
const csv=(v:string)=>`"${v.replaceAll('"','""')}"`;
if(!config.apiKey||!config.billingConfirmed)throw new Error('Set a paid GEMINI_API_KEY and GEMINI_BILLING_CONFIRMED=true before running paid benchmark requests.');
const provider=new GeminiProvider();const rows:string[]=[];
for(let i=0;i<samples.length;i++){const [category,notes]=samples[i];const workflow=i===3?'hr_onboarding':i===4?'software_release_architecture':'purchasing';const result=await provider.generate(`${promptFiles[workflow]}\n\nConvert these notes into a simple process draft. Keep unsupported data null.\n\n${notes}`,DraftSchema,6000);rows.push([String(i+1),category,workflow,notes,JSON.stringify(result.value),String(result.usage.inputTokens),String(result.usage.outputTokens),result.usage.costUsd.toFixed(8),'','','','','','',''].map(csv).join(','));console.log(`Completed sample ${i+1} of ${samples.length}`);}
const header=['sample_id','category','workflow','input_notes','processmap_output','input_tokens','output_tokens','cost_usd','claude_output','chatgpt_output','step_accuracy_1_to_5','groundedness_1_to_5','decision_accuracy_1_to_5','editing_effort_1_to_5','reviewer_notes'];const file=resolve('data',`ai-comparison-${new Date().toISOString().slice(0,10)}.csv`);await mkdir(resolve('data'),{recursive:true});await writeFile(file,[header.map(csv).join(','),...rows].join('\n'),'utf8');console.log(`Wrote ${file}`);
