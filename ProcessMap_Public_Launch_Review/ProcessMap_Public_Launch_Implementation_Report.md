# ProcessMap Public Launch — Implementation Report

**Date:** 2026-12-22  
**Project:** ProcessMap by Vision71 Technologies  
**Repository:** `https://github.com/zaidasim-sd/ProcessMap`  
**Branch:** `main`

## Summary of Changes

All 16 public launch requirements have been implemented in the codebase without altering core calculation logic or deploying to production.

| # | Requirement | Implementation | Files Modified |
|---|---|---|---|
| 1 | Remove `/#internal` analytics page | Removed `'internal'` from `View` and `ALL` in router, removed lazy import and route case in `App.tsx`, and removed the Internal Analytics section/button from `SettingsView`. | `src/router.ts`, `src/App.tsx`, `src/views/Workspace.tsx` |
| 2 | Add Vision71 contact details | Added confirmed email (`sales@vision71tech.com`), website (`https://vision71tech.com/`), and location (`Karachi, Pakistan`) to `ContactView`. | `src/views/Commercial.tsx` |
| 3 | Editor controls on tablet & mobile | Kept `decision`, `connect`, and `note` tools in the mobile toolbar (`mobile: true`). Removed `hide-sm` from the Share and Version (`v{n}`) controls in `ProcessShell`. | `src/editor/Editor.tsx`, `src/components/ProcessShell.tsx` |
| 4 | Fix editor header overlap at laptop width | Updated `.topbar` responsive breakpoint to `max-width: 1200px` to wrap `.tb-tabs` cleanly onto a second row below 1200px, avoiding overlap at 1200px/1024px/smaller widths. | `src/styles.css` |
| 5 | Fix "Add process step (A)" tooltip | Suppressed `data-tip` tooltip when `addOpen` is true so it never covers the step-type menu. | `src/editor/Editor.tsx` |
| 6 | Fix landing-page demo map preview | Removed `min-width: 820px` on `.pf-diagram svg` and set `max-width: 100%; overflow: hidden` so the full diagram scales cleanly inside its frame. | `src/styles.css` |
| 7 | Feed Purpose and Scope into SOP | Confirmed `DocumentView` and `toMarkdown` read and display `p.purpose` and `p.scope` (same fields used in `ReportView`), editable inline. | `src/views/DocumentView.tsx` |
| 8 | Singular & plural grammar | Added shared `plural()` helper in `src/engine/units.ts`. Applied to `fmtDuration` (`1 business day`), `DocumentView`, `ReportView`, and `AnalysisView`. | `src/engine/units.ts`, `src/views/DocumentView.tsx`, `src/views/ReportView.tsx`, `src/views/AnalysisView.tsx` |
| 9 | Standardise currency formatting | Added optional `forceDigits` param to `fmtMoney`. Enforced `0` decimals for monthly/annual totals and `2` decimals for per-request costs in `Metrics.tsx`. | `src/engine/units.ts`, `src/components/Metrics.tsx` |
| 10 | Clarify step-time table column | Updated Analysis step-time table headers to `Active (incl. repeats)` and `Waiting (incl. repeats)` with full `title` tooltips (`Expected ... per request (incl. repeats)`). | `src/views/AnalysisView.tsx` |
| 11 | Demo banner only on demo process | Guarded `<DemoBanner />` render in `ProcessShell` with `{process.isDemo && <DemoBanner />}`. | `src/components/ProcessShell.tsx` |
| 12 | Hide empty template categories | Computed category filter chips strictly from `ready` templates (`TEMPLATES.filter((t) => t.build)`). | `src/views/Workspace.tsx` |
| 13 | Add 404 page | Added `'notfound'` route fallback in `src/router.ts`, `NotFoundView` in `src/views/Commercial.tsx`, and route case in `src/App.tsx`. | `src/router.ts`, `src/views/Commercial.tsx`, `src/App.tsx` |
| 14 | Rewrite five-step introduction | Rewrote `STEPS` in `Onboarding.tsx` to match actual controls (`A`, `Q`, `C`, `N`), including decisions and branching. | `src/editor/Onboarding.tsx` |
| 15 | Metadata, social preview & favicon | Removed `claude:search` tag, added page title, description, Open Graph & Twitter tags, added `public/favicon.svg`, and copied a real app screenshot to `public/og-preview.png`. | `index.html`, `public/favicon.svg`, `public/og-preview.png` |
| 16 | Fonts & Privacy page accuracy | Accurately disclosed Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`) loading in `PrivacyView`. | `src/views/Commercial.tsx` |

## Limitations & Items Requiring Confirmation

- **Netlify Preview Deployment:** Not yet pushed/deployed from this environment because pushing to the remote requires valid GitHub credentials with access to `zaidasim-sd/ProcessMap`.
- **Production Domain:** No deployment was made to `https://processmap.vision71tech.com/`.
- **Glassbox Check:** Verified no occurrence of the internal name "Glassbox" appears in `index.html` or public-facing source files.
