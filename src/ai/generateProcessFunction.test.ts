import { afterEach, describe, expect, it, vi } from 'vitest';
declare const process: { env: Record<string, string | undefined> };
// @ts-expect-error The Netlify function is CommonJS for deployment.
import { handler } from '../../netlify/functions/generate-process.js';

describe('generate-process function', () => {
  const previousKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
    vi.unstubAllGlobals();
  });

  it('returns a validated edit proposal using a mocked provider response', async () => {
    process.env.GEMINI_API_KEY = 'server-test-key';
    process.env.GEMINI_MODEL = 'test-model';
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({
        name: 'Purchase approval', summary: 'Added a quality check.',
        steps: [
          { id: 'step-a', type: 'activity', label: 'Receive request', activeMinutes: null, waitingHours: null },
          { id: 'step-b', type: 'activity', label: 'Quality check', activeMinutes: null, waitingHours: null },
        ],
        connections: [{ sourceStepId: 'step-a', targetStepId: 'step-b' }],
      }) }] } }] }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const response = await handler({
      httpMethod: 'POST',
      headers: { 'x-nf-client-connection-ip': `test-${Date.now()}` },
      body: JSON.stringify({
        mode: 'edit', description: 'Add a quality check after receiving the request.',
        process: { name: 'Purchase approval', steps: [{ id: 'step-a', type: 'activity', label: 'Receive request' }], connections: [] },
      }),
    });

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).steps[1].label).toBe('Quality check');
    const [, request] = fetchMock.mock.calls[0] as unknown as [string, { body: string }];
    const prompt = JSON.parse(request.body).contents[0].parts[0].text;
    expect(prompt).toContain('Current process map JSON');
    expect(prompt).toContain('Preserve every existing step ID');
    expect(prompt).toContain('Add a quality check after receiving the request.');
  });

  it('rejects an unsupported operation before calling the provider', async () => {
    process.env.GEMINI_API_KEY = 'server-test-key';
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const response = await handler({ httpMethod: 'POST', headers: {}, body: JSON.stringify({ mode: 'other', description: 'hello' }) });
    expect(response.statusCode).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
