from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from pathlib import Path

OUT=Path(r"C:\Users\Administrator\Downloads\processmap-source\processmap\ProcessMap_Product_Recommendations.docx")
doc=Document()
sec=doc.sections[0]
sec.top_margin=Inches(.7); sec.bottom_margin=Inches(.7); sec.left_margin=Inches(.8); sec.right_margin=Inches(.8)

def font(run,size=12,bold=False,italic=False,name='Aptos'):
    run.font.name=name; run._element.rPr.rFonts.set(qn('w:eastAsia'),name)
    run.font.size=Pt(size); run.bold=bold; run.italic=italic; run.font.color.rgb=RGBColor(0,0,0)
    return run

normal=doc.styles['Normal']; normal.font.name='Aptos'; normal._element.rPr.rFonts.set(qn('w:eastAsia'),'Aptos'); normal.font.size=Pt(12); normal.font.color.rgb=RGBColor(0,0,0)
normal.paragraph_format.space_after=Pt(6); normal.paragraph_format.line_spacing=1.08
for key,size in [('Title',16),('Heading 1',16),('Heading 2',14)]:
    s=doc.styles[key]; s.font.name='Aptos'; s._element.rPr.rFonts.set(qn('w:eastAsia'),'Aptos'); s.font.size=Pt(size); s.font.bold=True; s.font.color.rgb=RGBColor(0,0,0)
    s.paragraph_format.space_before=Pt(10 if key!='Title' else 0); s.paragraph_format.space_after=Pt(5); s.paragraph_format.keep_with_next=True
    for b in s.element.xpath('./w:pPr/w:pBdr/w:bottom'):
        b.set(qn('w:val'),'nil')

def para(text='',boldlead=None,style=None):
    p=doc.add_paragraph(style=style)
    if boldlead and text.startswith(boldlead):
        font(p.add_run(boldlead),12,True); font(p.add_run(text[len(boldlead):]))
    else: font(p.add_run(text))
    return p
def bullet(label,text):
    p=doc.add_paragraph(style='List Bullet'); p.paragraph_format.left_indent=Inches(.25); p.paragraph_format.first_line_indent=Inches(-.15)
    font(p.add_run(label+' '),12,True); font(p.add_run(text)); return p
def h(text,level=1):
    p=doc.add_paragraph(style='Heading 1' if level==1 else 'Heading 2'); font(p.add_run(text),16 if level==1 else 14,True); return p
def cell_shading(cell,fill):
    tcPr=cell._tc.get_or_add_tcPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),fill); tcPr.append(shd)
def table(headers,rows,widths=None):
    t=doc.add_table(rows=1,cols=len(headers)); t.alignment=WD_TABLE_ALIGNMENT.LEFT; t.style='Table Grid'; t.autofit=False
    if widths:
        for c,w in zip(t.columns,widths): c.width=Inches(w)
    for c,txt in zip(t.rows[0].cells,headers):
        cell_shading(c,'E7E7E7'); c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
        p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(2); font(p.add_run(txt),12,True)
    for row in rows:
        cells=t.add_row().cells
        if widths:
            for c,w in zip(cells,widths): c.width=Inches(w)
        for c,txt in zip(cells,row):
            c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
            p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(2); p.paragraph_format.line_spacing=1
            font(p.add_run(txt),10)
    doc.add_paragraph().paragraph_format.space_after=Pt(1)
    return t
def code(title,text):
    p=doc.add_paragraph(); p.paragraph_format.keep_with_next=True; font(p.add_run(title),12,True)
    p=doc.add_paragraph(); p.paragraph_format.left_indent=Inches(.1); p.paragraph_format.right_indent=Inches(.1); p.paragraph_format.space_after=Pt(8)
    pPr=p._p.get_or_add_pPr(); shd=OxmlElement('w:shd'); shd.set(qn('w:fill'),'F2F2F2'); pPr.append(shd)
    for i,line in enumerate(text.strip().splitlines()):
        if i: p.add_run().add_break()
        font(p.add_run(line),9,name='Consolas')

# Title page kept intentionally plain
p=doc.add_paragraph(style='Title'); font(p.add_run('ProcessMap Product Recommendations'),16,True)
para('A practical path to a simpler and more useful product')
para('Prepared as feedback for the GlassBox ProcessMap idea')
h('Recommendation')
para('Continue to a focused pilot. Improve onboarding and guided mapping first. Check that users understand the analysis and want to return before investing in a broad automation platform.')
para('This document is based on the project description, the written feedback and the supplied screenshots. It is a set of recommendations, not a technical audit or user research report.')

h('1. Overall view')
para('ProcessMap already shows a useful journey. A person can map a process, see where time and cost build up, compare a proposed version and create a draft procedure or report. Keep this central experience.')
bullet('Product direction.','Help people understand a workflow, find one worthwhile improvement and decide what to do next.')
bullet('Near term.','Run a small pilot focused on how easily people create a map, understand the analysis and use the result.')
bullet('Later.','Explore automation after users show which steps they want to automate and the team defines how connected data will be protected.')
bullet('Strategic value.','A free diagnostic can demonstrate Vision71 capability and lead to useful conversations about process improvement and automation.')
para('My answer is yes, ProcessMap is worth taking to a focused pilot. A larger production investment should depend on evidence from target users.')

h('2. Clarify the decision tool feedback')
para('The screenshot shows that an Add decision tool already exists in the left toolbar. My earlier feedback said it was missing. A more accurate point is that I did not recognize how to create and complete a decision branch during a short first visit. The improvement is to make the tool easier to notice and guide the user after they select it.')
para('When a person adds a decision, the product could ask what question decides the next step, create Yes and No paths and show how to connect each path. It could also point out any branch that has not been connected.')
para('The analysis is a strength. It shows waiting, cost, effort, approvals, handoffs, repeated data entry and disconnected tools. Keep showing which details in the map led to each finding.')

h('3. Make the first map easier')
table(['Change','Recommendation','Value'],[
 ['Start with a goal','Ask what process the person wants to improve. Offer a template, a short guided start or a blank map.','Helps people begin without facing an empty canvas.'],
 ['Use clear labels','Label controls Add step, Add decision, Connect steps and Add start or end. Keep icons and shortcuts as extra help.','Makes the tools easier to discover.'],
 ['Guide decisions','Ask what question decides the next step. Create two named paths such as Yes and No. Let people rename or add paths.','Makes conditional work easier to understand.'],
 ['Keep the first form short','Ask for step name, owner, active time, waiting time and frequency first. Put cost and other details under More details.','Reduces the time needed to make a useful map.'],
 ['Make connections forgiving','Offer drag to connect and a menu to choose the next step. Show any decision paths that remain unconnected.','Reduces mistakes and rework.'],
 ['Add useful guidance','Explain the selected tool and show a short example based on the purchase approval map.','Teaches the user during the task.'],
 ['Show map readiness','Say Ready to analyse or list what needs attention. Include missing paths, disconnected steps or missing time assumptions.','Prevents confusing or incomplete results.'],
 ['Make experiments safe','Save automatically, keep undo and redo easy to find and let the user copy the current map as a proposed version.','Encourages people to try improvements.']
],[1.25,3.75,1.8])
para('A good first visit lets a new user adapt a small process, complete a decision with named paths and reach one understandable finding without needing a facilitator. Check this with users instead of assuming it.')

h('4. Make analysis lead to action')
para('Each finding should explain what in the process map triggered it, what assumptions affect it and what the user could do next. Make it clear when a number is a modelled estimate rather than an observed result.')
bullet('Show evidence.','For example, identify the step responsible for a large share of modelled waiting time and link back to its entered assumptions.')
bullet('Show uncertainty.','Separate information entered by the user from estimates. Point out missing details that could change the result.')
bullet('Suggest next steps.','Offer ideas such as reducing a queue, clarifying request information, setting an approval limit or checking whether two systems can share data.')
bullet('Make changes testable.','Let people change the proposed process and compare the measures. Label the result as an assumption until it has been measured in real work.')
bullet('Keep help optional.','Offer a Vision71 conversation about a specific issue, such as connecting two systems. Keep basic analysis available without a sales meeting.')
para('A one page Process Opportunity Brief could include the map, the main findings, key assumptions, one proposed improvement and an optional invitation to discuss implementation. Let the user choose whether to export or share it.')

h('5. Features and the value they could bring')
table(['When','Feature','Value to the user','Value to the product'],[
 ['First','Guided builder, templates, saving and map checks','Create a useful map with less effort.','More people complete the first visit.'],
 ['First','Private shareable summary','Get feedback from a colleague.','May bring new people through sharing.'],
 ['Next','Improvement guides linked to findings','Understand practical ways to improve a process.','Gives users a reason to return.'],
 ['Next','Record a baseline and later result','Compare the model with what happened in real work.','Builds trust and supports learning.'],
 ['Later pilot','Automation plan based on a validated process','See the needed systems, steps and exceptions before connecting accounts.','Checks demand without promising that every workflow can be automated.'],
 ['Later pilot','A small set of secure connections with human approval','Automate one clear use case, such as form intake, approval and status updates.','May lead to integration work or a paid product.'],
 ['Later','Run history, alerts, retries, access controls and a way to stop a workflow','Understand what happened and respond when something fails.','Needed before dependable production automation.']
],[.8,2.05,2.05,1.9])
para('A simpler automation product could start from a process map. The map already describes the owner, inputs, outputs and decisions. A Make this step easier action could suggest an automation plan and keep a person involved where approval or judgement is needed.')
para('Start with a test run and a small number of connections. Before live automation, decide how account permissions, credentials, data retention, audit history, failures and stopping a workflow will be handled.')
para('One possible business model is to keep basic mapping and analysis free, then explore team features, advanced reports or hands on automation help. Ask potential users about willingness to pay before choosing a model.')

h('6. Reach the right people')
para('The promise that anyone can map any process is broad. Lead with familiar tasks so people can recognize their own problem.')
table(['Audience','Example process','Why it may matter'],[
 ['Small businesses','Purchasing, onboarding and customer requests','Owners can see where work waits or repeats.'],
 ['Operations and finance','Invoice approval, expenses and month end work','Teams can review handoffs, time and costs.'],
 ['Sales and service','Lead to quote, order fulfilment and support escalation','Teams can clarify ownership and response delays.'],
 ['Consultants','Client discovery and process review','A shared map can support advisory work.'],
 ['Universities','Operations coursework and case exercises','Templates can introduce process improvement to students.']
],[1.5,2.35,2.95])
bullet('Make useful templates.','Create editable examples for common tasks and pages that answer the questions people search for.')
bullet('Show a short walkthrough.','In about a minute, show a template, a decision, an analysis finding, a comparison and a report.')
bullet('Run mapping sessions.','Use business events, partner groups and universities to demonstrate the product with real process examples.')
bullet('Invite colleagues.','Let users share a read only view or ask a colleague to review the map and its assumptions.')
bullet('Build trust.','Explain what information is stored, what is shared and how a demonstration differs from saved work.')

h('7. Test the idea before expanding')
table(['Test','What to observe','What a useful result looks like'],[
 ['Create a map','Can a first time user add steps and finish a decision without help?','Most target users complete a small map.'],
 ['Understand analysis','Can the user explain the main finding and the assumptions behind it?','They understand what the result says and what it does not say.'],
 ['Compare a change','Can the user change a proposed process and explain the difference?','They see comparison as a model to check, not a promise.'],
 ['Check return interest','Do users share, revisit or invite someone else?','There is evidence people want to use or discuss the result again.'],
 ['Check automation interest','Which step would they automate and what human review is needed?','Several users identify the same useful workflow.']
],[1.25,3.05,2.5])
para('Track how many people move from the landing page to a demo, from a map to analysis and from analysis to comparison or sharing. Ask what they would do next with the result. Do not use traffic alone as proof of value.')
para('Continue toward production if target users can make a credible map, understand its findings and see a useful next action. If they value the report but do not return, focus on the report and service conversation. If the same automation need appears repeatedly, test that workflow separately.')

h('8. Diagram ready PlantUML text')
para('These examples describe suggested user journeys. They are not a claim about what the prototype already does.')
code('Diagram A. First time user journey',r'''@startuml
left to right direction
start
:Choose a goal or template;
:Add or edit process steps;
:Add a decision and name its question;
:Label each outcome;
:Connect outcomes to next steps;
if (Map complete?) then (yes)
  :Review assumptions;
  :See analysis and top opportunity;
  :Try a proposed improvement;
  :Compare current and proposed;
  :Export or share a brief;
else (needs help)
  :Show missing item and guidance;
  :Return to map;
endif
stop
@enduml''')
code('Diagram B. Process insight to safe automation pilot',r'''@startuml
left to right direction
start
:Identify a valuable repeated step;
:Confirm baseline and desired outcome;
:Create an automation plan;
:Review trigger, data, actions and exceptions;
if (External system needed?) then (yes)
  :Show required connection and permissions;
  :Connect account with limited access;
else (no)
  :Use a manual or built in action;
endif
:Run a test with sample data;
if (Test passes and owner approves?) then (yes)
  :Enable with human approval where needed;
  :Record each run and outcome;
  if (Failure?) then (yes)
    :Alert owner and offer retry or rollback;
  else (no)
    :Measure actual time and errors;
  endif
else (no)
  :Revise the plan or keep the process manual;
endif
stop
@enduml''')
code('Diagram C. Product value and learning loop',r'''@startuml
left to right direction
rectangle "Useful template or workshop" as A
rectangle "Guided process map" as B
rectangle "Explainable analysis" as C
rectangle "Proposed improvement" as D
rectangle "Shareable brief" as E
rectangle "Measured pilot outcome" as F
rectangle "Automation or implementation help" as G
A --> B
B --> C
C --> D
D --> E
E --> F
C --> G : optional user choice
F --> B : update actual assumptions
F --> G : choose next improvement
G --> F : measure result
@enduml''')

h('9. Prepare for production')
para('Before adding accounts, saved work or live automation, agree how the product will handle these areas:')
bullet('Privacy.','Choose what is stored, how long it stays, how a user deletes it and what sharing means.')
bullet('Sharing.','Set clear access rules and let users turn off or revoke a shared link.')
bullet('Calculation trust.','Keep track of calculation versions, units, branch assumptions and missing information.')
bullet('Reliability.','Show whether work has saved and provide a way to recover from errors or export a backup.')
bullet('Accessibility.','Support keyboard use, readable labels and a list view for people who cannot use the diagram canvas easily.')
bullet('Automation safety.','Use limited permissions, protect credentials, record activity and make it easy to stop a workflow.')
bullet('Suggested assistance.','If the product adds generated ideas, label them clearly and ask before making changes or taking action.')
para('A separate engineering review should check the existing calculation engine, tests, saving approach, data format changes and security plan. This recommendation document does not inspect the source code.')

h('10. Suggested position to share')
para('I recommend taking ProcessMap into a focused pilot. The prototype already shows a strong value loop. It lets a person map a process, see where time and cost accumulate, compare a proposed change and create a useful output. My main usability feedback is that the decision tool exists, but a first time user may not recognize how to create and complete a branch. I would improve onboarding, clear labels, decision guidance and map checks first. I would also test useful templates, a shareable summary and whether users return or ask for implementation help. Automation could become a distinctive next step, but I recommend starting with a plan and one narrow pilot that keeps a person involved. I would support a production path if the pilot shows that target users can complete a map, understand the findings and see a worthwhile next action.')
h('Next actions',2)
bullet('Product and design.','Try a guided first map with people who have not used the product.')
bullet('Engineering.','Review saving, map checks, calculation explanations and production needs.')
bullet('Sales and business development.','Invite a small group of relevant prospects to mapping sessions and record what they need.')
bullet('Pilot owner.','Agree on who the pilot is for and how the team will decide whether to continue.')

# Plain footer with page number field
for section in doc.sections:
    fp=section.footer.paragraphs[0]; fp.alignment=WD_ALIGN_PARAGRAPH.CENTER
    font(fp.add_run('ProcessMap product recommendations   '),9)
    fld=OxmlElement('w:fldSimple'); fld.set(qn('w:instr'),'PAGE'); fp._p.append(fld)

doc.core_properties.title='ProcessMap Product Recommendations'
doc.core_properties.subject='Simple product improvement recommendations for the GlassBox ProcessMap idea'
doc.save(OUT)
print(OUT)
