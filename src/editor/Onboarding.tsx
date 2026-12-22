import { useEffect, useState } from 'react';
import { setPrefs } from '../store';

const STEPS = [
  { target: 'add-step', title: 'Add a process step', body: 'Choose Add process step in the toolbar. Select a step first to place the new step after it.' },
  { target: 'decision', title: 'Create a Yes or No decision', body: 'Choose Add decision and Yes or No paths. Enter the question, choose the step before it, and name both outcomes. Connect each open branch to its next step.' },
  { target: 'canvas', title: 'Connect two steps', body: 'Hover over a step and drag from one of its small handles to another step. Or choose the connector tool, then click two steps.' },
  { target: 'panel', title: 'Choose who is responsible', body: 'Select a step to open its properties. Pick the responsible department and role.' },
  { target: 'panel', title: 'Enter processing time', body: 'Enter active time (work) and waiting time (delay) separately. They are calculated differently.' },
  { target: 'analysis-tab', title: 'Open the analysis', body: 'The Analysis tab updates as you edit and explains every figure it shows.' },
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
