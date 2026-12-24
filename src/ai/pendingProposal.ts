import type { Process } from '../engine/types';

const pending = new Map<string, { process: Process; summary: string }>();

export function stageProcessProposal(id: string, process: Process, summary: string) {
  pending.set(id, { process, summary });
}

export function takeProcessProposal(id: string) {
  const value = pending.get(id);
  pending.delete(id);
  return value;
}
