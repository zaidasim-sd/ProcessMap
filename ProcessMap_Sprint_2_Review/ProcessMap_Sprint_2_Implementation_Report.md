# ProcessMap Sprint 2 — Implementation Report

**Date:** 2026-12-22  
**Project:** ProcessMap by Vision71 Technologies  
**Repository:** `https://github.com/zaidasim-sd/ProcessMap`  
**Branch:** `main`

## Summary of Implemented Requirements

| # | Requirement | Status | Key Files |
|---|---|---|---|
| 1 | Clear text labels on primary editor tools | Implemented | `src/editor/Editor.tsx`, `src/styles.css` |
| 2 | Decision creation question prompt & Yes/No guidance | Implemented | `src/editor/Editor.tsx`, `src/editor/Properties.tsx`, `src/engine/validate.ts` |
| 3 | "Ready to analyse" status on the map canvas | Implemented | `src/editor/Editor.tsx` |
| 4 | Rewritten 5-step guided introduction | Implemented | `src/editor/Onboarding.tsx` |
| 5 | Simplified first-step form (`More details` section) | Implemented | `src/editor/Properties.tsx` |
| 6 | Rule-based "Show the fix" action | Implemented | `src/engine/fixes.ts`, `src/views/AnalysisView.tsx` |
| 7 | Visual change highlights in Compare view | Implemented | `src/engine/fixes.ts`, `src/views/CompareView.tsx` |
| 8 | Four Vision71 workflow templates (confidentiality-safe) | Implemented | `src/data/templates.ts` |
| 9 | Nodemailer contact/enquiry integration (Netlify Function) | Implemented | `netlify/functions/send-enquiry.js`, `netlify.toml`, `.env.example`, `src/views/Commercial.tsx` |

## Security Note on SMTP Credentials
Credentials are **never** hardcoded in source control. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `ENQUIRY_TO_EMAIL` in **Netlify Site Settings → Environment variables**.
