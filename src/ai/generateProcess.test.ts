import { describe, expect, it } from 'vitest';
import { edge, makeNode, makeProcess } from '../engine/build';
import { buildEditedProcess, validateGeneratedPayload } from './generateProcess';

function fixture() {
  const start = makeNode('start', 'start', 'Start', null, {}, { x: 0, y: 100 });
  const intake = makeNode('step-intake', 'activity', 'Receive request', null, { a: 12, au: 'min', e: 2, r: 35, sys: ['Email'] }, { x: 200, y: 100 });
  const review = makeNode('step-review', 'approval', 'Manager review', null, { a: 20, au: 'min', w: 4, wu: 'h' }, { x: 460, y: 140 });
  const end = makeNode('end', 'end', 'End', null, {}, { x: 760, y: 140 });
  return makeProcess({ name: 'Purchase approval', nodes: [start, intake, review, end], edges: [edge(start.id, intake.id), edge(intake.id, review.id), edge(review.id, end.id)], settings: { ...makeProcess({ name: 'x', nodes: [], edges: [] }).settings, monthlyVolume: 200 } });
}

describe('AI edit proposals', () => {
  it('validates structured steps and connections before a draft can be built', () => {
    const payload = validateGeneratedPayload({
      name: 'Purchase approval',
      summary: 'Added a quality check.',
      steps: [
        { id: 'step-intake', type: 'activity', label: 'Receive request' },
        { id: 'step-review', type: 'approval', label: 'Manager review' },
        { id: 'step-check', type: 'activity', label: 'Quality check' },
      ],
      connections: [
        { sourceStepId: 'step-intake', targetStepId: 'step-review' },
        { sourceStepId: 'step-review', targetStepId: 'step-check', label: 'Yes' },
      ],
    });
    expect(payload.steps).toHaveLength(3);
    expect(payload.connections).toHaveLength(2);
    expect(payload.summary).toContain('quality check');
  });

  it('preserves saved process settings and existing unknown values while adding an undoable-ready draft', () => {
    const current = fixture();
    const originalJson = JSON.stringify(current);
    const draft = buildEditedProcess(current, validateGeneratedPayload({
      name: current.name,
      steps: [
        { id: 'step-intake', type: 'activity', label: 'Receive customer request' },
        { id: 'step-review', type: 'approval', label: 'Manager review', activeMinutes: 25 },
        { id: 'step-check', type: 'activity', label: 'Quality check' },
      ],
      connections: [
        { sourceStepId: 'step-intake', targetStepId: 'step-review' },
        { sourceStepId: 'step-review', targetStepId: 'step-check', label: 'Yes' },
      ],
    }));

    expect(JSON.stringify(current)).toBe(originalJson);
    expect(draft.settings.monthlyVolume).toBe(200);
    expect(draft.nodes.find((n) => n.id === 'step-intake')?.label).toBe('Receive customer request');
    expect(draft.nodes.find((n) => n.id === 'step-intake')?.active.value).toBe(12);
    expect(draft.nodes.find((n) => n.id === 'step-intake')?.employees).toBe(2);
    expect(draft.nodes.find((n) => n.label === 'Quality check')?.meta?.aiSuggested).toBe('true');
    expect(draft.nodes.find((n) => n.id === 'step-intake')?.position).toEqual({ x: 200, y: 100 });
    expect(draft.edges.some((e) => e.label === 'Yes')).toBe(true);
    expect(draft.edges.some((e) => e.source === 'start' && e.target === 'step-intake')).toBe(true);
    expect(draft.edges.some((e) => e.target === 'end' && draft.nodes.find((n) => n.id === e.source)?.label === 'Quality check')).toBe(true);
  });

  it('does not silently remove a saved step unless the instruction explicitly asks for removal', () => {
    const current = fixture();
    const payload = validateGeneratedPayload({ steps: [{ id: 'step-intake', type: 'activity', label: 'Receive request' }], connections: [] });
    expect(buildEditedProcess(current, payload).nodes.some((n) => n.id === 'step-review')).toBe(true);
    expect(buildEditedProcess(current, payload, 'Remove manager review').nodes.some((n) => n.id === 'step-review')).toBe(false);
  });

  it('rejects an ambiguous removal request when step names are duplicated', () => {
    const current = fixture();
    const duplicate = { ...current.nodes.find((n) => n.id === 'step-review')!, id: 'step-review-copy' };
    const withDuplicate = { ...current, nodes: [...current.nodes, duplicate] };
    const payload = validateGeneratedPayload({ steps: [{ id: 'step-intake', type: 'activity', label: 'Receive request' }], connections: [] });
    expect(() => buildEditedProcess(withDuplicate, payload, 'Remove Manager review')).toThrow(/more than one step matches/i);
  });
});
