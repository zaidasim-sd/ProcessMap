$out = Join-Path (Get-Location) 'ProcessMap_Current_Feedback_Response_2026-12-21.docx'
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Add()
$sel = $word.Selection
$sel.Font.Name = 'Aptos'
$sel.Font.Size = 12
function H($text) { $sel.Font.Name='Aptos'; $sel.Font.Size=16; $sel.Font.Bold=$true; $sel.TypeText($text); $sel.TypeParagraph(); $sel.Font.Size=12; $sel.Font.Bold=$false }
function P($text) { $sel.Font.Name='Aptos'; $sel.Font.Size=12; $sel.Font.Bold=$false; $sel.TypeText($text); $sel.TypeParagraph() }
H 'ProcessMap Current Feedback Response'
P '21 December 2026'
H 'Purpose'
P 'This fresh report addresses the latest review feedback. The objective is to prove a simple, reliable and useful process improvement tool. No public deployment or launch has occurred.'
H '1. Executed AI workflow'
P 'A controlled local demonstration was completed with fictional meeting notes using Gemini 3.5 Flash Lite.'
P '1. Notes were entered in the AI notes flow.'
P '2. The server generated a structured process draft.'
P '3. The draft opened in the normal editable ProcessMap editor.'
P '4. The generated steps and connections were reviewed.'
P '5. A step was renamed to test normal editing.'
P '6. Undo restored the previous step label.'
P '7. Ask AI generated a change proposal for an existing step.'
P '8. The proposal was rejected and the diagram remained unchanged.'
P '9. A Proposed copy was created and compared with the current process.'
P '10. The comparison displayed both diagrams and reported missing inputs instead of inventing time, cost or ROI values.'
H '2. Evidence captured'
P 'The following screenshots show the ProcessMap editor, process analysis and current versus proposed comparison. They are embedded as visual evidence of the application flow.'
$sel.InlineShapes.AddPicture((Join-Path (Get-Location) 'tmp\evidence-editor.png'), $false, $true)
$sel.TypeParagraph()
P 'Figure 1. Editable process map with the AI generated draft.'
$sel.InlineShapes.AddPicture((Join-Path (Get-Location) 'tmp\evidence-analysis.png'), $false, $true)
$sel.TypeParagraph()
P 'Figure 2. Analysis view showing calculated process information.'
$sel.InlineShapes.AddPicture((Join-Path (Get-Location) 'tmp\evidence-compare.png'), $false, $true)
$sel.TypeParagraph()
P 'Figure 3. Current and proposed process comparison.'
H '3. Test and build evidence'
P 'The automated test suite passed with 34 tests. TypeScript validation passed. The production build passed. Provider calls use a bounded timeout and no hidden retry loop.'
H '4. AI model, usage and cost control'
P 'The tested model was Gemini 3.5 Flash Lite because Gemini 3.1 Flash Lite had reached its rate limit. The successful generation used 401 input tokens and 766 output tokens. The successful suggestion used 2,463 input tokens and 75 output tokens. The estimated paid equivalent at the configured rates is approximately 0.003 US dollars. The actual run used the free tier. Paid billing is not enabled.'
H '5. Calculation verification'
P 'The engine distinguishes active processing time, waiting time, labour effort, projected savings and ROI. Active time drives labour. Waiting time contributes to elapsed cycle time. Parallel branches are handled separately from additive labour. Savings and ROI are projections from assumptions. Actual savings require measured before and after data. The demonstrated notes did not provide complete numeric inputs, so the application correctly displayed Not calculated.'
H '6. ARIS assessment'
P 'ARIS provides process mining from event logs, conformance analysis and simulation. ProcessMap currently focuses on simpler manual mapping, AI assisted drafting, editable diagrams and improvement comparison. ProcessMap does not yet ingest event logs or simulate resource constraints.'
H '7. Completed against the review feedback'
P 'AI generation, editable diagrams, Ask AI proposals, approval and rejection flow, undo, comparison, validation, cost logging, confidentiality gate, model selection, bounded provider calls and production build repair are implemented and demonstrated locally.'
H '8. Remaining work and blockers'
P 'The 20 case comparison against Claude and ChatGPT is pending because provider access and an approved comparison budget are not available. Paid Gemini billing is pending approval. External simplicity testing with Zaid, Hassan and first time users is pending. Centralized analytics, production authentication, durable server side limits, security review and a real Vision71 customer inquiry route remain pending. Trello integration, advanced automation connectors and paid subscriptions are intentionally deferred.'
H '9. Decisions required'
P 'Approve a one time evaluation cap of 5 US dollars for controlled Gemini testing with the monthly server stop enabled. Provide access and budget for the Claude and ChatGPT comparison. Confirm the schedule for external usability testing.'
H 'Conclusion'
P 'The core AI workflow is working locally and is auditable through the embedded evidence. The next decision is whether to fund controlled evaluation and independent user testing before any public deployment.'
$doc.SaveAs([ref]$out, 16)
$doc.Close()
$word.Quit()
Write-Output $out
