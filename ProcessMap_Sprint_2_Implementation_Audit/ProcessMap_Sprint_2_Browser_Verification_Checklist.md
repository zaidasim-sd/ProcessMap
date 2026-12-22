# Sprint 2 Browser Verification Checklist

**Status:** Not performed. Check each item only after actual browser interaction. Repeat core journeys at 1024px, 768px, 440px, and 390px viewport widths; record device/browser, result, and screenshot filename.

## Editor toolbar and canvas

- [ ] At each width, Add step, Add decision, Connect steps, and Add start/end labels are visible, readable, non-overlapping, and tappable.
- [ ] Activate each tool and confirm intended action; use A/Q/C shortcuts and Escape where applicable.
- [ ] Add start, add activity, add end. Check selection and properties.
- [ ] Confirm canvas status opens Analysis and identifies affected nodes; fix an issue and confirm status/warning updates.

## Decision workflow

- [ ] Add decision and enter a question; verify saved label.
- [ ] Connect first and second destinations from decision; verify automatic Yes then No labels.
- [ ] Connect a third destination; verify it is blocked with guidance.
- [ ] Relabel Yes to another value and verify warning. Restore Yes and verify warning clears.
- [ ] Delete Yes branch; verify missing Yes warning. Connect a new destination and verify it becomes Yes.
- [ ] Test only Yes, only No, neither branch, duplicate labels, and wrong labels.
- [ ] Undo and redo branch addition/deletion; verify labels and readiness restore accurately.

## Guided introduction and first-step form

- [ ] Open/replay onboarding. Use Back, Next, Skip, and Done; ensure no important controls are obscured.
- [ ] Create an activity. Confirm Basic information contains Name, Owner, Active time, and Waiting time.
- [ ] Confirm department, cost, employees, and other advanced information are under collapsed More details.
- [ ] Enter basic values, save/edit, collapse and reopen advanced details; confirm values persist.

## Show the fix and Compare

- [ ] Use realistic process data that yields each finding: waiting, effort, approvals, rework, duplicate entry.
- [ ] For each, record finding target and expected transformation, click Show the fix, confirm proposed version and unchanged current version.
- [ ] Click the same fix again; confirm safe no-op message and no additional reduction.
- [ ] Confirm Compare opens and shows the corresponding change. Unsupported finding should state no automatic fix.
- [ ] Create a comparison with added, modified, removed nodes; renamed and duplicate-labelled nodes; added/removed connections; and changed decision labels/destinations.
- [ ] Confirm summary rows and amber node/connector highlights in both diagrams match actual differences.

## Templates

- [ ] Open Trello Task Review Flow; inspect priority, peer and acceptance paths, revision loops; edit a node and confirm save.
- [ ] Open EZOrder Play Store Release Workflow; inspect test and approval/rejection paths; edit and confirm.
- [ ] Open Website Change Approval Workflow; inspect review/approval/revision/publish paths; edit and confirm.
- [ ] Open New Client Project Intake and Kickoff; inspect suitability, scoping, proposal, approval, close/revise/kickoff paths; edit and confirm.
- [ ] Confirm no personal/client names or Glassbox appear in public text or maps.

## Browser/runtime and responsive checks

At 1024px, 768px, 440px, and 390px:

- [ ] Check horizontal overflow, clipped labels, overlap, dialogs within viewport, touch targets, panel scrolling, and canvas pan/zoom/connect interaction.
- [ ] Inspect browser console and network for errors/failed requests.
- [ ] Refresh direct routes for templates, analysis, compare, contact, and enquiry; confirm correct render.
- [ ] Capture genuine screenshots for the Evidence Index. No screenshot should be marked as evidence until captured from the actual app/preview.

## Preview release

- [ ] Deploy only an authorized Netlify preview; do not change production.
- [ ] Repeat the journeys on preview, record exact preview URL, date, commit, runtime outcomes, and genuine evidence.
- [ ] Send preview for Az’s review only after preview checks; approval remains pending until actually received.
