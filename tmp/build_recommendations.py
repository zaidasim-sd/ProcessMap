from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, KeepTogether, Preformatted, HRFlowable)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from xml.sax.saxutils import escape
from pathlib import Path

OUT = Path(r"C:\Users\Administrator\Downloads\processmap-source\processmap\ProcessMap_Product_Recommendations.pdf")
NAVY=HexColor('#17382E'); GREEN=HexColor('#2F6853'); MINT=HexColor('#EAF2ED'); GOLD=HexColor('#D99B35')
INK=HexColor('#202B26'); MUTED=HexColor('#59665F'); LINE=HexColor('#DCE4DE'); PALE=HexColor('#F5F8F5')
pdfmetrics.registerFont(TTFont('Arial','C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-Bold','C:/Windows/Fonts/arialbd.ttf'))
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='CoverTitle',fontName='Arial-Bold',fontSize=29,leading=34,textColor=NAVY,spaceAfter=12))
styles.add(ParagraphStyle(name='Deck',fontName='Arial',fontSize=12,leading=18,textColor=MUTED,spaceAfter=16))
styles.add(ParagraphStyle(name='H1x',fontName='Arial-Bold',fontSize=19,leading=24,textColor=NAVY,spaceBefore=8,spaceAfter=9,keepWithNext=True))
styles.add(ParagraphStyle(name='H2x',fontName='Arial-Bold',fontSize=12.5,leading=16,textColor=GREEN,spaceBefore=8,spaceAfter=4,keepWithNext=True))
styles.add(ParagraphStyle(name='Bodyx',fontName='Arial',fontSize=8.8,leading=11.8,textColor=INK,spaceAfter=3))
styles.add(ParagraphStyle(name='Smallx',fontName='Arial',fontSize=8,leading=11,textColor=MUTED,spaceAfter=4))
styles.add(ParagraphStyle(name='Bulletx',fontName='Arial',fontSize=9.2,leading=13.4,leftIndent=12,firstLineIndent=-8,bulletIndent=0,textColor=INK,spaceAfter=4))
styles.add(ParagraphStyle(name='Cellx',fontName='Arial',fontSize=8,leading=11,textColor=INK))
styles.add(ParagraphStyle(name='CellHead',fontName='Arial-Bold',fontSize=8,leading=10,textColor=colors.white))
styles.add(ParagraphStyle(name='CodeLabel',fontName='Arial-Bold',fontSize=8.5,leading=11,textColor=GREEN,spaceBefore=4,spaceAfter=4))

def P(text, style='Bodyx'):
    return Paragraph(text,styles[style])
def bullet(label, text):
    return Paragraph(f'<b>{label}</b> {text}',styles['Bulletx'],bulletText='•')
def section(title, intro=None):
    out=[P(title,'H1x'),HRFlowable(width='100%',thickness=1,color=LINE,spaceAfter=9)]
    if intro: out.append(P(intro))
    return out
def table(data,widths,repeatRows=1):
    t=Table(data,colWidths=widths,repeatRows=repeatRows,hAlign='LEFT')
    t.setStyle(TableStyle([
      ('BACKGROUND',(0,0),(-1,0),NAVY),('TEXTCOLOR',(0,0),(-1,0),colors.white),
      ('GRID',(0,0),(-1,-1),0.45,LINE),('VALIGN',(0,0),(-1,-1),'TOP'),
      ('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),
      ('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),
      ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,PALE]),
    ])); return t
def cell(text,head=False): return P(text,'CellHead' if head else 'Cellx')
def codeblock(label, code):
    return KeepTogether([P(label,'CodeLabel'),Preformatted(code,ParagraphStyle(name='code'+str(abs(hash(code))),fontName='Courier',fontSize=7.1,leading=9.2,textColor=INK,backColor=PALE,borderColor=LINE,borderWidth=.5,borderPadding=7,leftIndent=5,rightIndent=5,spaceAfter=8))])
def footer(canvas,doc):
    canvas.saveState(); w,h=A4
    if doc.page>1:
      canvas.setStrokeColor(LINE);canvas.setLineWidth(.5);canvas.line(18*mm,15*mm,w-18*mm,15*mm)
      canvas.setFont('Arial',7.5);canvas.setFillColor(MUTED)
      canvas.drawString(18*mm,10*mm,'PROCESSMAP  /  PRODUCT RECOMMENDATIONS')
      canvas.drawRightString(w-18*mm,10*mm,f'{doc.page}')
    canvas.restoreState()

story=[]
# Cover
story += [Spacer(1,15*mm),P('ProcessMap','CoverTitle'),P('Product recommendations','CoverTitle'),
          HRFlowable(width=27*mm,thickness=3,color=GOLD,spaceBefore=4,spaceAfter=15),
          P('A practical path from a promising process-mapping prototype to a simpler, useful and discoverable product.','Deck'),
          Spacer(1,5*mm)]
cover=Table([[P('<b>Recommendation</b><br/>Continue to a focused, measurable pilot. Improve onboarding and guided mapping first; validate repeat use and demand before committing to a broad automation platform.','Bodyx')]],colWidths=[170*mm])
cover.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),MINT),('BOX',(0,0),(-1,-1),.8,LINE),('LEFTPADDING',(0,0),(-1,-1),13),('RIGHTPADDING',(0,0),(-1,-1),13),('TOPPADDING',(0,0),(-1,-1),13),('BOTTOMPADDING',(0,0),(-1,-1),13)]))
story += [cover,Spacer(1,7*mm),P('Prepared as feedback for the GlassBox ProcessMap idea','Smallx'),P('Based on the supplied prototype screenshots and review comments. Feature ideas and validation measures below are recommendations, not claims about existing capabilities.','Smallx'),PageBreak()]

# 1
story += section('1. Recommendation at a glance','ProcessMap already demonstrates a valuable loop: map a process, see where time and cost accumulate, compare a proposed version, and generate a draft procedure or report. Keep that core intact. The opportunity is to make the first successful outcome arrive faster and turn each insight into a clear next action.')
story += [bullet('Product direction.','Position it as a guided process-improvement workspace: understand a workflow, identify one worthwhile change, and decide what to do next.'),
          bullet('Near-term decision.','Approve a limited pilot focused on first-session completion, analysis comprehension and repeat use. Do not yet commit to building a general-purpose n8n or Zapier competitor.'),
          bullet('Automation direction.','Explore a simpler, process-aware automation layer as a later extension: convert a validated improvement into an integration or human-in-the-loop workflow, with clear safeguards.'),
          bullet('Strategic value.','A free diagnostic can attract operators and decision-makers, demonstrate Vision71’s capability, and create qualified conversations about implementation and automation.'),
          P('Straight answer: yes, it is worth taking to a focused pilot. A production investment should follow evidence that target users can finish a map, trust the findings, and return or request help.','Bodyx'),
          P('Scope note: this review is based on screenshots and the supplied written feedback, not a full usability study or code audit. The recommendations should be validated with people who run real processes.','Smallx')]

# 2
story += section('2. What the prototype already communicates','The screenshots show a coherent product foundation: a public landing page with templates and a live demo; a visual editor with a left-side decision tool and a properties panel; analysis with cycle time, waiting, cost and opportunities; comparison of current and proposed processes; and draft SOP/report outputs.')
story += [P('The earlier feedback said a conditional step was difficult to find. The screenshot confirms that “Add decision” is present in the left toolbar (with a Q shortcut). The product opportunity is therefore discoverability and guidance: make the tool’s purpose obvious, show how to connect outcomes, and help a first-time user finish a valid branch. This distinction makes the feedback more accurate and actionable.'),
          P('The Analysis view is a strong differentiator. It makes waiting, cost, effort, approvals, handoffs, repeated data entry and disconnected tools visible, then links findings back to the map. Preserve this evidence trail and make it easier to understand what to do about each finding.'),
          P('The demo also exposes a useful gap to address: an added decision with no outgoing paths appears as an attention item and leaves the comparison incomplete. The product should prevent or guide this state before it undermines confidence.')]

# 3
story += section('3. Make the first map feel simple','Do not hide process concepts behind a blank canvas. Offer a guided path for people who know their work but do not know diagramming conventions. Keep the full editor for users who want precision.')
rows=[[cell('Change',True),cell('Recommended experience',True),cell('Value',True)],
 [cell('Start with a goal'),cell('Ask “What process do you want to improve?” and “What starts it?” Offer templates, a short guided walkthrough, or an empty map.'),cell('Reduces the blank-canvas problem.')],
 [cell('Use plain-language actions'),cell('Give toolbar controls text labels such as “Add step,” “Add decision,” “Connect steps,” and “Add start or end.” Keep icons and keyboard shortcuts as secondary cues.'),cell('Improves discovery for first-time users.')],
 [cell('Guide decision setup'),cell('After adding a decision, ask “What question decides the next step?” Create two labelled branches by default, such as Yes and No; let users rename, add outcomes, and connect each route.'),cell('Makes branching concrete and prevents unfinished nodes.')],
 [cell('Offer a step form'),cell('Use a focused panel with only the essentials first: step name, owner, active time, waiting time, and frequency. Place optional cost, systems, inputs/outputs and notes under “More details.”'),cell('Gets a useful map created with less typing.')],
 [cell('Make connections forgiving'),cell('Allow drag-to-connect, click-to-connect and a simple “Next step” menu. When a decision is selected, show its unconnected branches inline.'),cell('Reduces connector precision and recovery effort.')],
 [cell('Add contextual guidance'),cell('Show a short explanation beside the selected node and a 3-step starter checklist. Offer “Show me how” examples based on the purchase approval map.'),cell('Teaches while the user is doing the task.')],
 [cell('Use a live completeness check'),cell('Show a small status such as “Ready to analyse” or “2 things to finish,” with actions to fix disconnected nodes, missing decision outcomes, and incomplete time assumptions.'),cell('Prevents surprising blank or partial results.')],
 [cell('Save a safe first draft'),cell('Autosave and keep undo/redo prominent. Offer “Duplicate as proposed” from the map so users can safely explore improvements.'),cell('Encourages experimentation and comparison.')]]
story += [table(rows,[34*mm,89*mm,47*mm]),Spacer(1,5),P('Suggested first-session target: a new user can create or adapt a small process, complete one decision with labelled paths, and reach one understandable finding without needing a tutorial or facilitator. Measure this in tests rather than assuming the current interface achieves it.','Smallx')]

story += [PageBreak()]
# 4
story += section('4. Turn analysis into a useful next step','Keep the analysis explainable. Each insight should show what in the user’s model triggered it, how material it appears, what uncertainty remains, and a practical next step. Avoid presenting a modelled estimate as an observed fact.')
rows=[[cell('Finding card should show',True),cell('Example treatment',True)],
 [cell('Evidence'),cell('“Supplier quotations account for 48% of modelled waiting time,” with the specific step and entered assumption linked to the map.')],
 [cell('Confidence and gaps'),cell('Separate user-entered values from estimates; flag missing or approximate inputs. Explain whether parallel paths, branch rates or capacity assumptions affect the result.')],
 [cell('A next action'),cell('Offer relevant options: reduce queue time, clarify intake requirements, set an approval limit, reuse entered data, or investigate a system integration.')],
 [cell('A way to test'),cell('Let a user model a change in the proposed process, compare the result, and record whether it is an assumption or a measured pilot outcome.')],
 [cell('Commercial handoff'),cell('Keep “Talk to Vision71” available, with a specific invitation tied to the finding: “Need help connecting these systems?” Make it helpful and optional.')]]
story += [table(rows,[42*mm,128*mm]),P('Add a “What would change this result?” control where practical. It could let a user adjust request volume, waiting time, approval rate or labour rate and see how conclusions move. This teaches sensitivity without claiming the model predicts reality.'),
          P('A useful shareable outcome is a one-page “Process Opportunity Brief”: a simplified map, top three evidence-backed findings, key assumptions, one proposed change and an invitation to discuss implementation. Let users export it or create a privacy-safe share link.')]

# 5
story += section('5. Feature opportunities and expected value','Sequence features around the core job. The automation concept is promising, but a broad connector catalogue and workflow runtime add meaningful security, support and reliability work. Prove the smaller jobs first.')
rows=[[cell('Priority',True),cell('Feature',True),cell('User value',True),cell('Product value',True)],
 [cell('Now'),cell('Guided builder, templates by role/use case, autosave, completeness checks, explainable findings'),cell('Reach a useful map and insight with less effort.'),cell('More completed first sessions; clearer demo story.')],
 [cell('Now'),cell('Shareable read-only brief with privacy controls and attribution'),cell('Get input from a manager or colleague without rebuilding the map.'),cell('Organic sharing and referral reach, if users choose to share.')],
 [cell('Next'),cell('Improvement playbooks tied to findings'),cell('Turn “what is wrong?” into “what can I try?”'),cell('Repeat visits and stronger perceived utility.')],
 [cell('Next'),cell('Evidence capture: baseline, pilot result, owner and review date'),cell('Compare the model with actual outcomes and retain learning.'),cell('Credibility, retention and reusable case studies with consent.')],
 [cell('Later pilot'),cell('Automation blueprint from a validated process'),cell('See required triggers, actions, approvals and exception routes before connecting accounts.'),cell('Tests demand for implementation without promising universal automation.')],
 [cell('Later pilot'),cell('A small set of secure, high-demand connectors and human approval steps'),cell('Automate one clear use case, such as form intake to approval and status updates.'),cell('Potential paid implementation or product tier; measurable integration demand.')],
 [cell('Later'),cell('Run history, alerts, retries, audit log, access control and rollback'),cell('Operate workflows safely and understand what happened.'),cell('Required foundation before dependable production automation.')]]
story += [PageBreak(),table(rows,[22*mm,49*mm,53*mm,46*mm]),P('A focused automation product could be easier than a general-purpose builder by starting from a process map: each step already has an owner, input, output, timing and decision. A “Make this step easier” action could suggest an automation blueprint, show required services and data, and preserve human approvals for sensitive or uncertain steps.'),
          P('Treat connected accounts and workflow execution as a separate product risk area. Before launch, define permission scopes, token storage, data retention and deletion, tenant isolation, audit trails, rate limits, retries, failure alerts, and a clear way to disable or roll back a workflow. Start with a sandbox or dry run and a narrow connector set.'),
          P('Possible business model to test: keep basic mapping and analysis free; offer paid team collaboration, private workspaces, advanced exports or measured tracking; sell automation setup and integration services where customers want hands-on help. Validate willingness to pay with interviews and pilot commitments before relying on any tier.','Bodyx')]

story += [PageBreak()]
# 6
story += section('6. Reach the people who feel the problem','“Anyone can map any process” is broad, but it can make marketing less concrete. Lead with familiar jobs and repeatable examples. Keep the free tool as the invitation; let the analysis and next step demonstrate the value.')
rows=[[cell('Audience / entry point',True),cell('Example use case',True),cell('Why it may resonate',True)],
 [cell('Small and growing businesses'),cell('Purchase approvals, onboarding, customer requests'),cell('Owners can see delays and overhead without buying enterprise process software.')],
 [cell('Operations and finance teams'),cell('Invoice approval, month-end close, expense claims'),cell('Maps connect handoffs and time/cost assumptions to operational questions.')],
 [cell('Sales and service teams'),cell('Lead-to-quote, order fulfilment, customer support escalation'),cell('A visible flow helps teams align around ownership and response delays.')],
 [cell('Consultants and agencies'),cell('Client discovery workshop and before/after process review'),cell('A useful workshop artifact can support paid advisory and delivery work.')],
 [cell('Education and universities'),cell('Student case exercises and operations coursework'),cell('Templates can introduce process thinking and bring new users into the product.')]]
story += [table(rows,[45*mm,56*mm,69*mm]),
          P('Growth recommendations:'),
          bullet('Own searchable questions.','Publish useful, focused templates and short pages around “purchase approval process template,” “invoice approval workflow,” “customer onboarding process,” and similar real tasks. Each should lead to an editable example, not just a generic product pitch.'),
          bullet('Make a short walkthrough.','Create a 60–90 second video: choose a template, add a decision, find the main delay in Analysis, test a change in Compare, and export a brief.'),
          bullet('Use workshops as distribution.','Run live process-mapping sessions at business events, expos, universities and partner communities. Send participants their sanitized map and opportunity brief afterward.'),
          bullet('Invite collaboration.','Allow a process owner to share a read-only link or invite a colleague to review ownership and assumptions. Show attribution and visibility before sharing.'),
          bullet('Turn insight into a helpful conversation.','For users who opt in, offer a review session with Vision71 focused on one measured opportunity. Do not gate basic analysis behind sales contact.'),
          bullet('Build trust in public.','Show what the model uses, what stays in the browser or account, what is shared, and how fictional demos differ from saved work. Provide plain-language privacy controls.')]

# 7
story += section('7. Pilot plan and decision criteria','Run a small, structured validation before widening scope. Recruit people who own or perform a process, including users without diagramming experience. The goal is to learn where they hesitate and whether the result matters enough to act on.')
rows=[[cell('Test',True),cell('What to observe',True),cell('Decision signal',True)],
 [cell('First map, unassisted'),cell('Can the user start, add ordinary steps and complete a decision branch? Where do they pause, mislabel or abandon?'),cell('Most target users can complete a small map with no facilitator; unresolved branching confusion is addressed.')],
 [cell('Analysis understanding'),cell('Can the user explain the top finding, its source assumptions and a plausible next step?'),cell('Users distinguish modelled estimates from actual measurements and find the result relevant.')],
 [cell('Compare usefulness'),cell('Can the user make one proposed change and explain how the measures changed?'),cell('Users understand comparison and do not interpret an unvalidated proposal as a guaranteed improvement.')],
 [cell('Reach and return'),cell('Which template or use case brought the user in? Do they share, revisit or invite a colleague?'),cell('At least one repeatable acquisition channel and clear evidence of return or referral interest.')],
 [cell('Automation demand'),cell('Which step would they automate, what service is involved, and what human check or exception is required?'),cell('Repeated demand for a narrow use case and willingness to join a bounded integration pilot.')]]
story += [table(rows,[34*mm,78*mm,58*mm]),P('Track a small funnel: landing page to demo, demo to first saved/exported map, map to analysis viewed, analysis to proposed comparison, and share/contact/revisit. Ask a short exit question: “What would you do next with this result?” Do not rely on traffic alone; a useful product should help people finish a task.'),
          P('Suggested decision after the pilot: continue toward production only if target users can produce a credible map and understand the findings, and there is evidence of repeat use, sharing or qualified service demand. If users value the diagnostic but rarely return, focus on a strong free report and consulting lead path. If a common automation need appears repeatedly, test that one workflow separately.')]

# 8 diagrams
story += section('8. Diagram-ready PlantUML','The following text is intended for conversion into diagrams. It describes recommended flows, not current implemented behavior.')
story += [codeblock('Diagram A. Recommended first-time user journey',r'''@startuml
left to right direction
skinparam shadowing false
skinparam roundcorner 12
start
:Choose a goal or template;
:Add / edit process steps;
:Add decision and name its question;
:Label each outcome (Yes / No or custom);
:Connect outcomes to next steps;
if (Map complete?) then (yes)
  :Review assumptions;
  :See analysis and top opportunity;
  :Try one proposed improvement;
  :Compare current vs proposed;
  :Export or share opportunity brief;
else (needs help)
  :Show missing item and inline guidance;
  :Return to map;
endif
stop
@enduml'''),PageBreak(),
          codeblock('Diagram B. Process insight to safe automation pilot',r'''@startuml
left to right direction
skinparam shadowing false
skinparam roundcorner 12
start
:Identify a repeated, valuable process step;
:Confirm baseline and desired outcome;
:Generate automation blueprint;
:Review trigger, data, actions and exceptions;
if (Needs external system?) then (yes)
  :Show required connector and permissions;
  :Connect account with least privilege;
else (no)
  :Use manual or built-in action;
endif
:Run dry test with sample data;
if (Test passes and owner approves?) then (yes)
  :Enable with human approval where needed;
  :Log run, status and outcome;
  if (Failure?) then (yes)
    :Alert owner and provide retry / rollback;
  else (no)
    :Measure actual time and error change;
  endif
else (no)
  :Revise blueprint or keep process manual;
endif
stop
@enduml'''),PageBreak(),
          codeblock('Diagram C. Product value and learning loop',r'''@startuml
left to right direction
skinparam shadowing false
skinparam roundcorner 12
rectangle "Useful template / search / workshop" as A
rectangle "Guided process map" as B
rectangle "Explainable analysis" as C
rectangle "Proposed improvement" as D
rectangle "Shareable brief / team discussion" as E
rectangle "Measured pilot outcome" as F
rectangle "Automation or implementation help" as G
A --> B
B --> C
C --> D
D --> E
E --> F
C --> G : optional, user-led
F --> B : update actual assumptions
F --> G : choose next improvement
G --> F : measure delivered result
@enduml'''),PageBreak()]

# 9
story += section('9. Product risks to resolve before production','The prototype can remain lightweight while validation proceeds. Production scope should be driven by which user journeys and data need to persist or be shared.')
rows=[[cell('Area',True),cell('Recommendation',True)],
 [cell('Data and privacy'),cell('Define data classification, retention/deletion, sharing defaults, backups, encryption and tenant boundaries before accounts and cloud storage. Make demo mode unmistakably fictional.')],
 [cell('Accounts and sharing'),cell('Specify roles, ownership transfer, read-only links, link expiration/revocation and audit visibility. Make sharing opt-in and understandable.')],
 [cell('Calculation trust'),cell('Version the calculation rules and assumptions. Show units, branch probabilities, parallel-path treatment and what data is missing. Preserve reproducibility for exported reports.')],
 [cell('Reliability'),cell('Add validation and recovery for save failures, stale versions, imports/exports and malformed maps. Provide a visible save state and exportable backup.')],
 [cell('Accessibility and usability'),cell('Test keyboard navigation, visible labels, contrast, screen-reader names for diagram controls, and a non-canvas list editing route.')],
 [cell('Automation security'),cell('Use scoped OAuth, encrypted credential storage, secret isolation, audit logs and explicit user revocation. Build retries, idempotency, rate-limit handling, safe previews and kill switches before live execution.')],
 [cell('AI-generated assistance'),cell('If adding AI suggestions, label them as suggestions, cite the map evidence they use, require user confirmation before changing a process or executing an action, and avoid sending process data without clear consent.')]]
story += [table(rows,[37*mm,133*mm]),
          P('An architecture review should examine the existing separation between the calculation engine and the UI, the unit tests, persistence model, schema/version migration strategy, security model and export behavior. This memo does not claim to have inspected those implementation details.'),
          P('Suggested release sequence: public demo and usability fixes; account-backed saving and sharing after demand is verified; team features after collaboration tests; one controlled automation pilot only after the security and operational requirements above are met.'),PageBreak()]

# 10
story += section('10. Proposed response and next actions','The most actionable next step is to invite the team to validate a focused pilot rather than approve a large feature build immediately.')
story += [P('Suggested position to share:'),
          P('<i>“I recommend taking ProcessMap into a focused pilot. The prototype already shows a strong value loop: map a real process, see where time and cost accumulate, compare a proposed change and generate a useful output. My main usability feedback is that the decision tool exists, but a first-time user may not recognize how to create and complete a branch. I would improve onboarding, plain-language controls, guided decision setup and map-completeness feedback first. I would also test role-based templates, a shareable opportunity brief and whether users return or ask for implementation help. Automation could become a distinctive next layer, but I recommend starting with a blueprint and one narrow, human-approved integration pilot after demand and security requirements are clear. I would support a production path if the pilot shows that target users can complete a map, understand the evidence and see a worthwhile next action.”</i>','Bodyx'),
          P('Proposed immediate actions:'),
          bullet('Product/design.','Prototype the guided first-map flow and decision setup; test with several people unfamiliar with the product.'),
          bullet('Engineering.','Review data persistence, map validation, calculation explainability and production risks; estimate only the pilot scope.'),
          bullet('Sales/BD.','Select a small set of relevant prospects or partners and run facilitated mapping sessions; record use case, pain point and next action.'),
          bullet('Pilot owner.','Agree on target audience, success measures and a review point before expanding functionality.'),
          HRFlowable(width='100%',thickness=1,color=LINE,spaceAfter=8),
          P('Prepared from the project description, the supplied feedback, and the five ProcessMap screenshots. No live user research, analytics, security assessment or source-code architecture audit was included.','Smallx')]

doc=SimpleDocTemplate(str(OUT),pagesize=A4,rightMargin=20*mm,leftMargin=20*mm,topMargin=18*mm,bottomMargin=21*mm,title='ProcessMap Product Recommendations',author='Vision71 Product Feedback')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(OUT)
