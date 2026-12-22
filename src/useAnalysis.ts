import { useMemo } from 'react';
import { calculate, MISSING_LABEL, type ProcessResult } from './engine/calc';
import { findings, type Finding } from './engine/findings';
import type { Process } from './engine/types';
import { validate, type ValidationIssue } from './engine/validate';

export interface Analysis {
  r: ProcessResult;
  issues: ValidationIssue[];
  findings: Finding[];
  missingByNode: Map<string, string[]>;
}

export function analyse(p: Process): Analysis {
  const r = calculate(p);
  const issues = validate(p);
  const f = findings(p, r);
  const missingByNode = new Map<string, string[]>();
  for (const m of r.missing) {
    if (!missingByNode.has(m.nodeId)) missingByNode.set(m.nodeId, []);
    missingByNode.get(m.nodeId)!.push(MISSING_LABEL[m.field]);
  }
  return { r, issues, findings: f, missingByNode };
}

export function useAnalysis(p: Process | undefined): Analysis | null {
  return useMemo(() => (p ? analyse(p) : null), [p]);
}
