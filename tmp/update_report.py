from docx import Document
from docx.enum.text import WD_BREAK
from docx.shared import Pt
src = 'ProcessMap_Implementation_Updated_From_Desktop.docx'
out = 'ProcessMap_Progress_Update_2026-12-21.docx'
doc = Document(src)
first = doc.paragraphs[0]
break_p = first.insert_paragraph_before()
break_p.add_run().add_break(WD_BREAK.PAGE)
items = [
    ('h1', 'ProcessMap Progress Update'),
    ('normal', '21 December 2026'),
    ('h2', 'Review objective'),
    ('normal', 'Prove a simple and reliable process improvement flow. This remains an internal prototype. No public deployment or launch has occurred.'),
    ('h2', 'Completed and demonstrated'),
    ('bullet', 'A controlled live test used Gemini 3.5 Flash Lite and fictional order meeting notes. The first draft was reviewed and accepted in the editor. The notes named no times, costs, volumes or individual owners, and these values stayed unknown.'),
    ('bullet', 'A process step was renamed, then restored with Undo. Ask AI returned one step update proposal. It was rejected and the map remained unchanged.'),
    ('bullet', 'A proposed process copy was created and edited. Compare showed the current and proposed maps side by side. It correctly reported missing inputs and incomplete branch probabilities without claiming savings.'),
    ('bullet', 'The successful requests used 401 input and 766 output tokens for generation, then 2,463 input and 75 output tokens for the suggestion. At paid Gemini 3.5 Flash Lite rates, the estimated combined equivalent is about $0.003. The actual test used Google’s free tier, not paid billing.'),
    ('bullet', 'Validation passed: 34 unit tests, TypeScript check and production build. A single request timeout was added so provider failures do not trigger hidden retries.'),
    ('h2', 'Calculation and ARIS review'),
    ('normal', 'The engine separates active work from waiting. Active work drives labour effort. Waiting contributes to elapsed cycle time and is labour only when the step says staff remain occupied. Parallel work uses the longest branch for elapsed time and adds labour across branches. Estimated savings and ROI are projections from entered assumptions. Actual savings require measured before and after operating data, which this prototype does not have.'),
    ('normal', 'ARIS covers process mining from event logs, analysis of real execution and simulation of process variants. ProcessMap is a simpler manual and AI assisted model with time and cost analysis. It does not yet ingest event logs, verify actual execution or simulate resource constraints. Sources: https://aris.com/platform/process-mining/ and https://aris.com/platform/simulation/.'),
    ('h2', 'Pending and blockers'),
    ('bullet', 'Paid Gemini billing is not enabled. Free tier testing is limited to fictional notes because Google may use free tier prompts and replies to improve its products.'),
    ('bullet', 'The 20 case comparison with Claude and ChatGPT has not been run. Their API credentials and reviewer scoring are unavailable, so there are no accuracy, relevance, hallucination, timing or cross provider cost results.'),
    ('bullet', 'External simplicity testing with Zaid, Hassan and first time users has not been scheduled or completed.'),
    ('bullet', 'Central analytics, production authentication, durable usage limits, security review, and a real customer inquiry route to Vision71 remain pending. Trello and advanced automation remain out of the current priority.'),
    ('h2', 'Decision requested'),
    ('normal', 'Approve or decline a one time $5 maximum evaluation cap for Gemini 3.5 Flash Lite with the monthly server stop enabled. Paid tests must wait for billing approval. Claude and ChatGPT comparison access and any separate provider budget are also required before the 20 case comparison can produce actual results.'),
]
for kind, text in items:
    style = 'Heading 1' if kind == 'h1' else 'Heading 2' if kind == 'h2' else 'List Paragraph' if kind == 'bullet' else 'Normal'
    p = break_p.insert_paragraph_before(text, style=style)
    if kind == 'normal' and text.startswith('21 December'):
        for r in p.runs:
            r.bold = True
# Keep the new update concise and consistent with the existing document's heading fonts.
doc.save(out)
print(out)
