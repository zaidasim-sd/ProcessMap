import { useEffect, useState } from 'react';
import { setPrefs } from '../store';

const STEPS = [
  { target: 'add-step', title: 'Start your process', body: 'Add a start point and give your process a meaningful name at the top of the screen so everyone knows what it covers.' },
  { target: 'add-step', title: 'Add process steps', body: 'Use Add step to create activities such as reviewing a request, preparing a document or approving something.' },
  { target: 'canvas', title: 'Add decisions', body: 'Use Add decision to ask a question like “Has the request been approved?”. Each decision uses clear Yes and No branches.' },
  { target: 'canvas', title: 'Connect the process', body: 'Use Connect steps (or drag between step handles) to link activities. Connect two destinations from each decision; they are labelled Yes, then No. Connect each outcome to its next step.' },
  { target: 'analysis-tab', title: 'Review and improve', body: 'Check the Ready to analyse status directly on the map, review findings, click Show the fix, and compare your current and proposed process.' },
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
