# ProcessMap Sprint 2 Testing Report

**Date:** 22 December 2026

## Automated checks

| Check | Result |
|---|---|
| `npm test -- --run` | Passed: 2 files, 30 tests |
| `npm run build` | Passed: Vite production build, single-file output |
| `npx tsc --noEmit` | Passed: no TypeScript diagnostics |
| `git diff --check` | Passed: no whitespace errors; Git emitted line-ending normalization warnings only |

Vitest reports the Vite CJS API deprecation warning. No test failure remains.

## Coverage actually exercised

- Existing unit tests cover calculations, validation input errors, and finance calculations.
- Sprint 2 tests verify four buildable template names, minimum graph size, labelled decision destinations, and no Glassbox or example personal names in template JSON.
- Decision tests cover zero/one/two outgoing branches, duplicate/incorrect labels, canonical Yes/No assignment, branch deletion outcome availability, validation status, and all built-in template decision pairs.
- Show the fix tests independently cover all five supported transformation types, current-process preservation, modified diff visibility, safe repeat rejection, and unsupported finding rejection.
- Compare tests cover node rename, duplicate names, added/removed nodes, added/removed connections, and changed destination/decision label.
- Diagram rendering is wired to highlight changed node and edge IDs, but visual rendering remains unverified without browser execution.

## Manual and runtime checks

Not performed in this environment: local browser workflow, desktop/tablet/mobile viewport checks (including 1024, 768, 440, and 390 px), browser console/network checks, direct route refresh, genuine screenshots, and Netlify preview verification. Therefore no runtime or responsive behavior is claimed as passed.

## Browser verification checklist

Use `ProcessMap_Sprint_2_Browser_Verification_Checklist.md`. It covers all product journeys at **1024px, 768px, 440px, and 390px**, including editor tools, all decision outcomes, readiness updates, onboarding, first-step fields, each Show the fix rule, Current/Proposed comparison, and all four templates. Record actual browser/runtime results and screenshots; do not mark them passed from source inspection.

## Test limitations

The test suite uses pure engine fixtures; it does not mount React components or exercise pointer/touch interactions. Preview deployment was not attempted. No push or production deployment was made.
