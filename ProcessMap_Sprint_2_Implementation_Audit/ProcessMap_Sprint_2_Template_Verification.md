# ProcessMap Sprint 2 Template Verification

## Trello Task Review Flow

**Stages:** In Progress → Peer Review → Acceptance Review → Done.  
**Decisions:** Priority shortcut; peer review passed; accepted.  
**Outcomes/loops:** Yes routes through the priority shortcut; No routes to peer review. A No outcome at review returns to In Progress.  
**Roles:** Task Owner, Peer Reviewer, Acceptance Reviewer.  
**Confidentiality:** Generic roles; source search found no personal/client names or Glassbox.  
**Verification:** Process builder and labels inspected; automated buildable/decision-edge assertions pass. Browser loading/editing not tested.

## EZOrder Play Store Release Workflow

**Stages:** Prepare release candidate → Test the application → Document test results and release notes → Submit release for approval → Publish approved release.  
**Decisions:** Tests passed; release approved.  
**Outcomes/loops:** Test failure returns to release preparation; rejection also returns to preparation.  
**Roles:** Release Engineer, QA Tester, Release Approver.  
**Confidentiality:** Generic roles; no personal/client names or Glassbox in source.  
**Verification:** Process builder and labelled targets inspected; automated assertions pass. Browser loading/editing not tested.

## Website Change Approval Workflow

**Stages:** Prepare website change → Review the change → Publish approved change.  
**Decision:** Approved for publication?  
**Outcomes/loops:** Yes publishes; No returns to preparation.  
**Roles:** Developer / Change Owner, Reviewer / Approver.  
**Confidentiality:** Generic role names; no personal/client names or Glassbox in source.  
**Verification:** Process builder and labelled targets inspected; automated assertions pass. Browser loading/editing not tested.

## New Client Project Intake and Kickoff

**Stages:** Enquiry received → Review requirements → Scope project → Prepare proposal → Submit for approval → Schedule kickoff.  
**Decisions:** Suitability, scope acceptance, proposal approval.  
**Outcomes/loops:** Unsuitable enquiry closes; scope and proposal can be revised; rejected proposal closes.  
**Roles:** Prospective Client Contact, Project Team, Business Development, Approver.  
**Confidentiality:** Generic roles; no personal/client names or Glassbox in source.  
**Verification:** Process builder and labelled targets inspected; automated assertions pass. Browser loading/editing not tested.

## Shared limitations

Automated assertions establish that every decision in all built-in templates has exactly one Yes and one No outgoing edge to an existing node. Priority and revision meaning is represented by the question text and branch destinations. This does not establish a successful in-app editing journey. Actual template cards and process maps should be opened on a local/preview browser before approval.
