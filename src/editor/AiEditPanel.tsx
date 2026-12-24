import { useState } from 'react';
import type { Process } from '../engine/types';
import { buildEditedProcess, proposeProcessEdit } from '../ai/generateProcess';
import { metric, Stat } from '../components/Metrics';
import { useAnalysis } from '../useAnalysis';

function conciseSummary(value?: string) {
  const text = (value || '').replace(/\s+/g, ' ').trim();
  if (!text) return 'Review the highlighted changes.';
  return text.length > 105 ? `${text.slice(0, 102).trimEnd()}…` : text;
}

export function AiEditPanel({ process, proposal, onPropose, onAccept, onDiscard, initialSummary }: {
  process: Process;
  proposal: Process | null;
  onPropose: (p: Process, summary?: string) => void;
  onAccept: () => void;
  onDiscard: () => void;
  initialSummary?: string;
}) {
  const [instruction, setInstruction] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(initialSummary || '');
  const before = useAnalysis(process)!;
  const afterProcess = proposal || process;
  const after = useAnalysis(afterProcess)!;

  function friendlyError(err: unknown): string {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('did not return a change')) return msg;
    if (/50[234]|temporarily|busy|unavailable|overload/i.test(msg)) {
      return 'The AI service is temporarily busy. Please try again in a moment.';
    }
    if (/fetch|network|timeout/i.test(msg)) {
      return 'Could not reach the AI service. Please check your connection and try again.';
    }
    return 'We could not prepare this suggestion right now. Please try again in a moment.';
  }

  async function submit() {
    if (!consent || !instruction.trim() || busy || proposal) return;
    setBusy(true); setError('');
    try {
      let result;
      try {
        result = await proposeProcessEdit(process, instruction.trim());
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : '';
        if (/50[234]|temporarily|busy|unavailable|overload/i.test(msg)) {
          await new Promise((r) => setTimeout(r, 800));
          result = await proposeProcessEdit(process, instruction.trim());
        } else {
          throw firstErr;
        }
      }
      const draft = buildEditedProcess(process, result, instruction.trim());
      if (JSON.stringify({ name: draft.name, nodes: draft.nodes, edges: draft.edges }) === JSON.stringify({ name: process.name, nodes: process.nodes, edges: process.edges })) {
        throw new Error('The AI did not return a change to review. Your saved process is unchanged. Please try a more specific instruction.');
      }
      const short = conciseSummary(result.summary);
      setSummary(short);
      onPropose(draft, short);
    } catch (err) {
      setError(friendlyError(err));
    } finally { setBusy(false); }
  }

  return (
    <div className="ai-edit-panel">
      <div className="ai-edit-intro">
        <span className="ai-edit-icon" aria-hidden="true">✦</span>
        <div><h2>Describe a change</h2><p>{proposal ? 'Review the highlighted changes before accepting.' : 'Preview your change, then choose whether to keep it.'}</p></div>
      </div>
      {proposal ? (
        <>
          <div className="ai-proposal-status" role="status"><strong>Draft preview</strong><span>{conciseSummary(summary)}</span></div>
          <div className="notice amber ai-review-note">Review highlighted steps and branches. Times are estimates; blank values are unknown.</div>
          <section className="ai-calc-preview" aria-label="Calculated process comparison">
            <div><h3>Calculated comparison</h3><p>Uses your entered values.</p></div>
            {before.r.status === 'none' && after.r.status === 'none' ? <p className="ai-calc-empty">Add processing times or costs to calculate results.</p> : <div className="ai-calc-columns">
              <div><strong>Current</strong><Stat label="Cycle time" m={metric(before, process, 'cycle')} /><Stat label="Cost per request" m={metric(before, process, 'cost')} /></div>
              <div><strong>Draft</strong><Stat label="Cycle time" m={metric(after, afterProcess, 'cycle')} /><Stat label="Cost per request" m={metric(after, afterProcess, 'cost')} /></div>
            </div>}
          </section>
          <div className="ai-proposal-actions">
            <button className="btn primary" onClick={onAccept}>Accept change</button>
            <button className="btn ghost" onClick={onDiscard}>Discard draft</button>
          </div>
          <p className="fine">Accepted changes can be undone.</p>
        </>
      ) : (
        <>
          <div className="notice ai-privacy-notice"><strong>Before you send</strong><span>Your instruction and map steps go to AI. Don’t include confidential information.</span></div>
          <label className="field ai-instruction-field"><span>Your instruction</span>
            <textarea rows={4} maxLength={2000} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="For example: Add a quality check after packing, then send failed items back for rework." />
          </label>
          <label className="ai-consent"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>I agree to send this instruction and map steps to AI.</span></label>
          <button className="btn primary ai-submit" disabled={!consent || !instruction.trim() || busy} onClick={() => void submit()}>
            {busy ? <><span className="ai-button-spinner" aria-hidden="true" /> Preparing map suggestion…</> : 'Preview map change'}
          </button>
          {busy && <p className="fine" role="status" aria-live="polite">Preparing a draft. Your saved map is unchanged.</p>}
          {error && <div className="notice amber" role="alert">{error}</div>}
        </>
      )}
    </div>
  );
}
