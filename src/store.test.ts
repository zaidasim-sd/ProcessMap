import { afterEach, describe, expect, it, vi } from 'vitest';

describe('demo reset safety', () => {
  afterEach(() => {
    vi.resetModules();
    localStorage.clear();
  });

  it('restores demo records without deleting a user-created process', async () => {
    const storage = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      clear: () => storage.clear(),
      removeItem: (key: string) => storage.delete(key),
    };
    (globalThis as any).window = {
      setTimeout: (fn: () => void) => { fn(); return 1; },
      clearTimeout: () => undefined,
    };
    const store = await import('./store');
    const state = store.getState();
    const demo = state.processes['demo-current'];
    expect(demo).toBeTruthy();
    store.addProcess({ ...demo, id: 'user-reset-safety-test', name: 'My saved process', isDemo: false });
    store.resetDemo();
    expect(store.getState().processes['user-reset-safety-test']?.name).toBe('My saved process');
    expect(store.getState().processes['demo-current']).toBeTruthy();
  });
});
