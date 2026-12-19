# Week 2 Action Plan for ProcessMap

For discussion with Haroon. Owners and dates remain for the team to agree.

1. **Make reset safe (High, low effort).** Scope reset to demo records; offer export before clearing. Acceptance: a created fictional process remains recoverable after demo reset.
2. **Make QA runnable (High, medium).** Resolve Vite/Vitest config loading and add repeatable browser checks for blank creation, editing, branches, delete, undo/redo and refresh.
3. **Verify local save and recovery (Critical, medium).** Test debounce, refresh/reopen, unavailable storage, import/export. Document browser/device scope. Acceptance: JSON round-trip preserves nodes, edges, assumptions and notes.
4. **Verify exports (High, medium).** Open PNG, SVG, CSV, JSON, Markdown and HTML; test characters, filenames, diagram scale and print-to-PDF.
5. **Simplify SOP output (High, low).** Remove duplicate decision paths; summarize proposed changes; test renamed steps and branching models.
6. **Fix list readability (High, low).** Wrap step labels or expose full labels on selection. Check long labels and branches at laptop/tablet widths.
7. **Reconcile analysis and comparison (High, medium).** Check calculations independently; preserve missing-input behavior and show trade-offs next to benefits.
8. **Test mobile tasks (High, medium).** Exercise navigation, pan/zoom, edit, properties, analysis, compare, document, report and export on phone/tablet. Define supported mobile scope.
9. **Decide Share scope (Critical, high).** Keep disclosure until secure links, read/edit permissions, revocation and cross-browser tests exist.
10. **Align first-run and launch promises (High, high).** Decide local demo versus multi-user service; align privacy, telemetry, account and pricing language; test the five-step editor introduction with nontechnical users.

## Suggested Week 2 outputs
- Reproducible smoke checks and a test matrix.
- Verified export samples.
- Safer reset plus backup/import path.
- SOP cleanup and list label fix.
- Mobile test notes and explicit launch scope for accounts/sharing.
