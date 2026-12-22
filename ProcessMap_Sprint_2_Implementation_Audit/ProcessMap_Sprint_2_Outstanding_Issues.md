# ProcessMap Sprint 2 Outstanding Issues and Action Plan

## Implementation gaps

The implementation gaps from the first audit have been corrected: decision edges now receive canonical Yes/No labels, validation requires the exact pair, comparisons use stable IDs and include connection changes, and all supported Show the fix rules have direct tests. No code-level implementation blocker was identified in this pass. This does not mean the product is ready for approval because interactive browser verification remains outstanding.

## Browser and preview verification

| Priority | Outstanding item | Why it matters | Verification |
|---|---|---|---|
| High | Exercise decision branch creation, connection labels, deletion, warnings, and undo/redo | Engine rules are tested, but React Flow interactions and history were not exercised | Follow the checklist at 1024, 768, 440, and 390 px |
| High | Apply each of five fixes through Analysis UI and inspect Compare | Pure transformations pass; UI navigation and persisted proposed data are not browser verified | Run realistic fixtures for waiting, effort, approvals, rework, duplicate entry; retry each fix |
| High | Open and edit all four workflow templates | Source and graph structure tests pass, but loading/editability is untested | Select each template from library, edit, refresh route, and inspect outcomes |
| Medium | Check toolbar, canvas status, onboarding, and basic properties layout at all target widths | Responsive layout and touch target behavior are not runtime verified | Use checklist and record overflow, clipping, focus, and interaction |
| Medium | Check browser console, network, and public route refresh on preview | Production-only runtime issues may not appear in unit tests | Inspect console/network and direct-route refresh on preview |
| High | Netlify preview and approval | No preview was deployed; user explicitly prohibited unauthorized deployment | Obtain appropriate deployment authorization, deploy preview, verify, then submit to Az; production must remain untouched |

No genuine screenshots were captured during this pass. Do not treat the empty `evidence` folder as verification evidence. See `ProcessMap_Sprint_2_Browser_Verification_Checklist.md`.
