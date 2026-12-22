import { useEffect, useState } from 'react';
import { setPrefs } from '../store';

const STEPS = [
  { target: 'add-step', title: 'Add process steps', body: 'Use Add process step (A) to place activities, approvals, waiting periods, documents, system steps or external parties. If a step is selected, the new one connects after it.' },
  { target: 'canvas', title: 'Add decisions and branches', body: 'Use Add decision (Q) to split a workflow into multiple paths. Connect steps using the Connector tool (C) or by dragging between step handles, then label each branch.' },
  { target: 'panel', title: 'Assign roles and notes', body: 'Select any step to open its Properties panel, assign a department and role, and add context. Use Add text note (N) for callouts directly on the canvas.' },
  { target: 'panel', title: 'Enter times and costs', body: 'Record active working time, waiting time, people involved and branch probabilities. Active work and waiting delays are calculated separately.' },
  { target: 'analysis-tab', title: 'Review analysis and documents', body: 'Switch to Analysis, Compare, Document or Report at any time. Every metric, finding and draft SOP updates automatically from your map.' },
];

export function Onboarding({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const s = STEPS[i];
  useEffect(() => {
    document.querySelectorAll('.tour-on').forEach((e) => e.classList.remove('tour-on'));
    document.querySelector(`[data-tour="${s.target}"]`)?.classList.add('tour-on');
    return () => document.querySelectorAll('.tour-on').forEach((e) => e.classList.remove('tour-on'));
  }, [s.target]);
  const finish = () => {
    setPrefs({ onboardingDone: true });
    onClose();
  };
  return (
    <div className="coach" role="dialog" aria-label="Quick introduction">
      <div className="coach-count">
        {i + 1} of {STEPS.length}
      </div>
      <h3>{s.title}</h3>
      <p>{s.body}</p>
      <div className="row spread">
        <button className="link-btn" onClick={finish}>
          Skip introduction
        </button>
        <div className="row gap8">
          {i > 0 && (
            <button className="btn ghost sm" onClick={() => setI(i - 1)}>
              Back
            </button>
          )}
          <button className="btn primary sm" onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : finish())}>
            {i < STEPS.length - 1 ? 'Next' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
