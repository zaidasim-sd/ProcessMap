import { useEffect, useState } from 'react';
import { registerConsent, revokeConsent, TERMS_VERSION } from './client';
import { setPrefs, useStore } from '../store';

export function ConsentGate(){
 const consent=useStore(s=>s.prefs.aiConsent);const accepted=consent?.accepted===true&&consent.termsVersion===TERMS_VERSION;const [loading,setLoading]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{if(accepted){setLoading(true);registerConsent().catch(e=>setError(e.message)).finally(()=>setLoading(false));}},[accepted]);
 async function change(checked:boolean){setError('');setLoading(true);try{if(checked)await registerConsent();else await revokeConsent();setPrefs({aiConsent:{accepted:checked,termsVersion:TERMS_VERSION,acceptedAt:Date.now()}});}catch(e){setError(e instanceof Error?e.message:'Could not record your choice.');if(!checked)setPrefs({aiConsent:{accepted:false,termsVersion:TERMS_VERSION,acceptedAt:Date.now()}});}finally{setLoading(false);}}
 return <div className="ai-consent"><label className="check-row"><input type="checkbox" checked={accepted} disabled={loading} onChange={e=>void change(e.target.checked)}/><span>I am at least 18, have permission to share this content, and it contains no confidential or personal information.</span></label><p className="fine">Notes go to Google Gemini. This local test uses the free tier, where Google may use prompts and replies to improve its products. Do not submit real business notes. ProcessMap does not save notes or output. Its usage log contains token totals, estimated cost, date, anonymous visitor token and terms version. <a href="#privacy">Privacy</a> and <a href="#terms">Terms</a>. Legal review required before launch.</p>{loading&&<p className="fine">Recording your choice…</p>}{error&&<p className="notice amber" role="alert">{error}</p>}</div>;
}
