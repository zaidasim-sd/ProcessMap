import { defaultSettings, edge, makeNode as N, makeProcess, uid } from '../engine/build';
import { autoLayout } from '../engine/layout';
import type { Department, FinanceInputs, Process, ScenarioDef } from '../engine/types';

/* All templates use fictional organisations and fictional demonstration assumptions.
   They are illustrative only and are not industry benchmarks. */

const dept = (id: string, name: string, hourlyRate: number | null): Department => ({ id, name, hourlyRate });

export interface TemplateInfo {
  id: string;
  name: string;
  category: string;
  summary: string;
  complexity: 'Simple' | 'Moderate' | 'Detailed';
  build?: () => Process;
  planned?: boolean;
}

const lay = (p: Process) => autoLayout(p);

export function purchaseCurrent(): Process {
  const D = [dept('ops', 'Operations', 18), dept('proc', 'Procurement', 22), dept('fin', 'Finance', 28), dept('mgmt', 'Management', 55)];
  return lay(
    makeProcess({
      name: 'Purchase Request to Purchase Order',
      category: 'Procurement',
      description: 'How a department’s purchase need becomes an approved purchase order at Northbridge Packaging Ltd. (a fictional manufacturer).',
      purpose: 'Obtain goods and services at the right price, with appropriate budget control and authorisation.',
      scope: 'From the moment a department identifies a need until the purchase order is sent to the selected supplier.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 120, currency: 'USD', swimlanes: true }),
      nodes: [
        N('s', 'start', 'Purchase need identified', null),
        N('n1', 'activity', 'Raise purchase request', 'ops', { a: 15, w: 0, e: 1, sys: ['Manual paperwork', 'Email'], tags: ['repetitive-entry'], role: 'Requesting employee', desc: 'The requester completes a paper or emailed request form with item, quantity and justification.' }),
        N('n2', 'approval', 'Department manager review', 'ops', { a: 10, w: 4, e: 1, r: 35, role: 'Department manager', sys: ['Email'], desc: 'The manager checks the need and signs the request.' }),
        N('d1', 'decision', 'Request complete?', 'ops', { e: null }),
        N('n3', 'activity', 'Collect supplier quotations', 'proc', { a: 45, w: 16, e: 1, sys: ['Email', 'WhatsApp'], tags: ['handoff', 'visibility'], role: 'Buyer', desc: 'The buyer contacts at least three suppliers and waits for their prices.' }),
        N('n4', 'activity', 'Prepare quotation comparison', 'proc', { a: 30, w: 0, e: 1, sys: ['Excel'], tags: ['repetitive-entry', 'manual-verification'], role: 'Buyer' }),
        N('n5', 'activity', 'Check budget availability', 'fin', { a: 15, w: 4, e: 1, sys: ['Accounting software', 'Excel'], tags: ['manual-verification'], role: 'Management accountant' }),
        N('n6', 'approval', 'Management approval', 'mgmt', { a: 10, w: 8, e: 1, tags: ['approval-delay'], role: 'Operations director', sys: ['Email'] }),
        N('d2', 'decision', 'Approved?', 'mgmt', { e: null }),
        N('d3', 'decision', 'Can the request be clarified?', 'mgmt', { e: null }),
        N('n7', 'document', 'Create purchase order', 'proc', { a: 20, w: 0, e: 1, sys: ['ERP'], tags: ['repetitive-entry'], role: 'Buyer', desc: 'Details from the request and the chosen quotation are re-typed into the ERP.' }),
        N('n8', 'activity', 'Send purchase order to supplier', 'proc', { a: 5, w: 0, e: 1, sys: ['Email'], role: 'Buyer' }),
        N('e1', 'end', 'Purchase order issued', null),
        N('e2', 'end', 'Request closed', null),
      ],
      edges: [
        edge('s', 'n1'),
        edge('n1', 'n2'),
        edge('n2', 'd1'),
        edge('d1', 'n3', 'Yes', 90),
        edge('d1', 'n1', 'No', 10, 2),
        edge('n3', 'n4'),
        edge('n4', 'n5'),
        edge('n5', 'n6'),
        edge('n6', 'd2'),
        edge('d2', 'n7', 'Yes', 85),
        edge('d2', 'd3', 'No', 15),
        edge('d3', 'n4', 'Yes', 65),
        edge('d3', 'e2', 'No', 35),
        edge('n7', 'n8'),
        edge('n8', 'e1'),
      ],
    }),
  );
}

export const demoFinance = (): FinanceInputs => ({
  implementation: 2500,
  development: 6000,
  integration: 1500,
  training: 500,
  migration: null,
  software: 120,
  hosting: 40,
  maintenance: 150,
  otherRecurring: null,
  otherBenefits: null,
  volume: null,
  realization: 50,
});

export const scenarioDefaults = (base?: Partial<ScenarioDef>): ScenarioDef[] => [
  { id: 'conservative', defined: false, volume: null, labourRateChange: 0, processingTimeChange: 0, waitingTimeChange: 0, reworkChange: 0, adoption: 100, implementationCost: null, recurringCost: null, realization: null },
  { id: 'base', defined: true, volume: null, labourRateChange: 0, processingTimeChange: 0, waitingTimeChange: 0, reworkChange: 0, adoption: 100, implementationCost: null, recurringCost: null, realization: null, ...base },
  { id: 'optimistic', defined: false, volume: null, labourRateChange: 0, processingTimeChange: 0, waitingTimeChange: 0, reworkChange: 0, adoption: 100, implementationCost: null, recurringCost: null, realization: null },
];

export function purchaseProposed(): Process {
  const D = [dept('ops', 'Operations', 18), dept('proc', 'Procurement', 22), dept('fin', 'Finance', 28), dept('mgmt', 'Management', 55)];
  return lay(
    makeProcess({
      name: 'Purchase Request to Purchase Order',
      category: 'Procurement',
      variant: 'proposed',
      description: 'A proposed way of working for the same fictional manufacturer. Improvements are modelled, not implemented.',
      purpose: 'Obtain goods and services at the right price, with appropriate budget control and authorisation.',
      scope: 'From the moment a department identifies a need until the purchase order is sent to the selected supplier.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 120, currency: 'USD', swimlanes: true }),
      nodes: [
        N('s', 'start', 'Purchase need identified', null),
        N('p1', 'activity', 'Submit structured digital request', 'ops', { a: 8, w: 0, e: 1, mode: 'system-assisted', sys: ['Custom application'], role: 'Requesting employee', desc: 'A guided form captures item, quantity, cost centre and justification once.' }),
        N('p2', 'approval', 'Manager approves in app', 'ops', { a: 5, w: 2, e: 1, r: 35, mode: 'system-assisted', sys: ['Custom application'], role: 'Department manager' }),
        N('pd1', 'decision', 'Request complete?', 'ops', { e: null }),
        N('p3', 'system', 'Route request automatically', 'proc', { a: 0, w: 0, e: 0, sys: ['Custom application'] }),
        N('p4', 'activity', 'Request quotations via supplier portal', 'proc', { a: 15, w: 16, e: 1, mode: 'system-assisted', sys: ['External portal'], role: 'Buyer', desc: 'Suppliers submit prices into one standard form.' }),
        N('p5', 'system', 'Automated budget check', 'fin', { a: 2, w: 0, e: 0, sys: ['Accounting software'], tags: ['integration'], desc: 'Requires an integration with the accounting system (proposed).' }),
        N('p6', 'system', 'Automatic quotation comparison', 'proc', { a: 10, w: 0, e: 1, mode: 'system-assisted', sys: ['Custom application'], role: 'Buyer', desc: 'The buyer reviews a ranked comparison prepared by the system.' }),
        N('p7', 'approval', 'Digital management approval', 'mgmt', { a: 5, w: 4, e: 1, mode: 'system-assisted', sys: ['Custom application'], role: 'Operations director' }),
        N('pd2', 'decision', 'Approved?', 'mgmt', { e: null }),
        N('pd3', 'decision', 'Can the request be clarified?', 'mgmt', { e: null }),
        N('p8', 'document', 'Review auto-prepared purchase order', 'proc', { a: 5, w: 0, e: 1, mode: 'system-assisted', sys: ['ERP'], role: 'Buyer' }),
        N('p9', 'system', 'Send purchase order via portal', 'proc', { a: 1, w: 0, e: 0, sys: ['ERP'] }),
        N('e1', 'end', 'Purchase order issued', null),
        N('e2', 'end', 'Request closed', null),
      ],
      edges: [
        edge('s', 'p1'),
        edge('p1', 'p2'),
        edge('p2', 'pd1'),
        edge('pd1', 'p3', 'Yes', 97),
        edge('pd1', 'p1', 'No', 3, 2),
        edge('p3', 'p4'),
        edge('p3', 'p5'),
        edge('p4', 'p6'),
        edge('p5', 'p6'),
        edge('p6', 'p7'),
        edge('p7', 'pd2'),
        edge('pd2', 'p8', 'Yes', 88),
        edge('pd2', 'pd3', 'No', 12),
        edge('pd3', 'p6', 'Yes', 67),
        edge('pd3', 'e2', 'No', 33),
        edge('p8', 'p9'),
        edge('p9', 'e1'),
      ],
    }),
  );
}

function salesOrder(): Process {
  const D = [dept('sales', 'Sales', 16), dept('fin', 'Finance', 22), dept('wh', 'Warehousing', 12), dept('log', 'Logistics', 14), dept('cust', 'Customer', null)];
  return lay(
    makeProcess({
      name: 'Sales Order Fulfilment',
      category: 'Sales',
      description: 'From a confirmed customer order to delivery and invoicing at Meridian Home Supplies (fictional distributor).',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 600 }),
      nodes: [
        N('s', 'start', 'Customer order received', null),
        N('a1', 'activity', 'Enter sales order', 'sales', { a: 12, w: 1, sys: ['Email', 'CRM', 'Excel'], tags: ['repetitive-entry'] }),
        N('a2', 'approval', 'Credit check', 'fin', { a: 8, w: 3, sys: ['Accounting software'] }),
        N('a3', 'activity', 'Check stock', 'wh', { a: 10, w: 2, sys: ['ERP'] }),
        N('d1', 'decision', 'Stock available?', 'wh', { e: null }),
        N('a4', 'waiting', 'Await replenishment', 'wh', { e: null, w: 3, wu: 'd' }),
        N('a5', 'activity', 'Pick and pack', 'wh', { a: 25, w: 4, e: 1, cap: 40 }),
        N('a6', 'activity', 'Arrange delivery', 'log', { a: 15, w: 1, wu: 'd', sys: ['Email', 'WhatsApp'] }),
        N('a7', 'external', 'Customer receives goods', 'cust', { e: null, w: 1, wu: 'd' }),
        N('a8', 'document', 'Create invoice', 'fin', { a: 10, w: 0, sys: ['Accounting software'], tags: ['repetitive-entry'] }),
        N('e', 'end', 'Order fulfilled', null),
      ],
      edges: [edge('s', 'a1'), edge('a1', 'a2'), edge('a2', 'a3'), edge('a3', 'd1'), edge('d1', 'a5', 'Yes', 80), edge('d1', 'a4', 'No', 20), edge('a4', 'a5'), edge('a5', 'a6'), edge('a6', 'a7'), edge('a7', 'a8'), edge('a8', 'e')],
    }),
  );
}

function invoiceApproval(): Process {
  const D = [dept('fin', 'Finance', 22), dept('ops', 'Budget holders', 35), dept('sup', 'Supplier', null)];
  return lay(
    makeProcess({
      name: 'Invoice Approval',
      category: 'Finance',
      description: 'Supplier invoices from receipt to scheduled payment at Lakeshore Trading Co. (fictional).',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 400 }),
      nodes: [
        N('s', 'start', 'Supplier invoice received', null),
        N('a1', 'activity', 'Register invoice', 'fin', { a: 8, w: 4, sys: ['Email', 'Excel'], tags: ['repetitive-entry'] }),
        N('a2', 'activity', 'Match to purchase order and delivery', 'fin', { a: 15, w: 0, rp: 20, rd: 20, tags: ['manual-verification', 'rework'], sys: ['ERP', 'Excel'] }),
        N('d1', 'decision', 'Details match?', 'fin', { e: null }),
        N('a3', 'external', 'Supplier corrects discrepancy', 'sup', { e: null, w: 2, wu: 'd' }),
        N('a4', 'approval', 'Budget holder approval', 'ops', { a: 5, w: 1, wu: 'd', tags: ['approval-delay'], sys: ['Email'] }),
        N('a5', 'approval', 'Finance manager approval', 'fin', { a: 5, w: 8, r: 40 }),
        N('a6', 'activity', 'Schedule payment', 'fin', { a: 5, w: 0, sys: ['Accounting software'] }),
        N('e', 'end', 'Payment scheduled', null),
      ],
      edges: [edge('s', 'a1'), edge('a1', 'a2'), edge('a2', 'd1'), edge('d1', 'a4', 'Yes', 85), edge('d1', 'a3', 'No', 15), edge('a3', 'a4'), edge('a4', 'a5'), edge('a5', 'a6'), edge('a6', 'e')],
    }),
  );
}

function warehouseReceiving(): Process {
  const D = [dept('wh', 'Warehousing', 12), dept('qc', 'Quality control', 16), dept('proc', 'Procurement', 22), dept('fin', 'Finance', 22)];
  return lay(
    makeProcess({
      name: 'Warehouse Receiving',
      category: 'Logistics',
      description: 'Inbound deliveries from unloading to put-away at a fictional regional distribution centre.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 450 }),
      nodes: [
        N('s', 'start', 'Delivery arrives', null),
        N('a1', 'activity', 'Unload and count', 'wh', { a: 30, w: 0.5, e: 2 }),
        N('a2', 'document', 'Check against delivery note', 'wh', { a: 10, w: 0, sys: ['Manual paperwork'], tags: ['manual-verification'] }),
        N('a3', 'activity', 'Quality inspection', 'qc', { a: 20, w: 4, cap: 25 }),
        N('d1', 'decision', 'Passes inspection?', 'qc', { e: null }),
        N('a4', 'activity', 'Update stock records', 'wh', { a: 10, w: 0, sys: ['ERP', 'Excel'], tags: ['repetitive-entry', 'duplicate-records'] }),
        N('a5', 'activity', 'Put away', 'wh', { a: 20, w: 0 }),
        N('a6', 'document', 'Send goods received note to finance', 'fin', { a: 5, w: 0, sys: ['Email'] }),
        N('a7', 'activity', 'Return to supplier', 'proc', { a: 25, w: 1, wu: 'd', sys: ['Email'] }),
        N('e1', 'end', 'Stock available', null),
        N('e2', 'end', 'Goods returned', null),
      ],
      edges: [edge('s', 'a1'), edge('a1', 'a2'), edge('a2', 'a3'), edge('a3', 'd1'), edge('d1', 'a4', 'Yes', 92), edge('d1', 'a7', 'No', 8), edge('a4', 'a5'), edge('a5', 'a6'), edge('a6', 'e1'), edge('a7', 'e2')],
    }),
  );
}

function onboarding(): Process {
  const D = [dept('hr', 'Human resources', 20), dept('it', 'IT', 24), dept('proc', 'Procurement', 22), dept('fin', 'Finance', 28), dept('mgmt', 'Management', 55)];
  return lay(
    makeProcess({
      name: 'Employee Onboarding',
      category: 'Human resources',
      description: 'From accepted offer to a productive first week at a fictional professional services firm.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 6 }),
      nodes: [
        N('s', 'start', 'Offer accepted', null),
        N('a1', 'document', 'Prepare employment contract', 'hr', { a: 45, w: 1, wu: 'd', sys: ['Manual paperwork', 'Email'] }),
        N('a2', 'activity', 'Confirm start date', 'hr', { a: 10, w: 0, sys: ['Email'] }),
        N('a3', 'activity', 'Set up IT accounts', 'it', { a: 30, w: 1, wu: 'd', tags: ['repetitive-entry'] }),
        N('a4', 'activity', 'Order equipment', 'proc', { a: 20, w: 3, wu: 'd' }),
        N('a5', 'activity', 'Register on payroll', 'fin', { a: 15, w: 4, sys: ['Accounting software'], tags: ['repetitive-entry'] }),
        N('a6', 'activity', 'First-day induction', 'hr', { a: 120, w: 0, e: 2 }),
        N('a7', 'activity', 'Agree training plan', 'mgmt', { a: 60, w: 0 }),
        N('e', 'end', 'Employee onboarded', null),
      ],
      edges: [edge('s', 'a1'), edge('a1', 'a2'), edge('a2', 'a3'), edge('a2', 'a4'), edge('a2', 'a5'), edge('a3', 'a6'), edge('a4', 'a6'), edge('a5', 'a6'), edge('a6', 'a7'), edge('a7', 'e')],
    }),
  );
}

function enquiryToQuote(): Process {
  const D = [dept('sales', 'Sales', 18), dept('ops', 'Operations', 20), dept('mgmt', 'Management', 55)];
  return lay(
    makeProcess({
      name: 'Customer Enquiry to Quotation',
      category: 'Sales',
      description: 'How a customer enquiry becomes a sent quotation at a fictional industrial components supplier.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 180 }),
      nodes: [
        N('s', 'start', 'Enquiry received', null),
        N('a1', 'activity', 'Log enquiry', 'sales', { a: 10, w: 1, sys: ['WhatsApp', 'Email', 'CRM'], tags: ['repetitive-entry'] }),
        N('a2', 'activity', 'Clarify requirements', 'sales', { a: 20, w: 1, wu: 'd', sys: ['Email'] }),
        N('d1', 'decision', 'Standard product?', 'sales', { e: null }),
        N('a3', 'activity', 'Price from list', 'sales', { a: 15, w: 0, sys: ['Excel'] }),
        N('a4', 'activity', 'Technical costing', 'ops', { a: 60, w: 1, wu: 'd', sys: ['Excel'] }),
        N('a5', 'document', 'Prepare quotation', 'sales', { a: 30, w: 0, sys: ['Excel'], tags: ['repetitive-entry'] }),
        N('a6', 'approval', 'Discount approval', 'mgmt', { a: 10, w: 8 }),
        N('a7', 'activity', 'Send quotation', 'sales', { a: 5, w: 0, sys: ['Email'] }),
        N('e', 'end', 'Quotation sent', null),
      ],
      edges: [edge('s', 'a1'), edge('a1', 'a2'), edge('a2', 'd1'), edge('d1', 'a3', 'Yes', 70), edge('d1', 'a4', 'No', 30), edge('a3', 'a5'), edge('a4', 'a5'), edge('a5', 'a6'), edge('a6', 'a7'), edge('a7', 'e')],
    }),
  );
}

function taskReviewWorkflow(): Process {
  const D = [dept('dev', 'Delivery team', 25), dept('peer', 'Peer reviewer', 30), dept('acc', 'Acceptance reviewer', 40)];
  return lay(
    makeProcess({
      name: 'Trello Task Review Flow',
      category: 'Operations',
      description: 'How a task moves from active work through peer review, acceptance review, and completion with feedback loops.',
      purpose: 'Ensure every deliverable meets quality standards before being marked complete.',
      scope: 'From work in progress through peer review, acceptance review, and Done.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 80 }),
      nodes: [
        N('s', 'start', 'Task started', null),
        N('t1', 'activity', 'In Progress', 'dev', { a: 120, w: 0, role: 'Task Owner' }),
        N('d0', 'decision', 'Priority shortcut?', 'dev', { e: null }),
        N('t2', 'approval', 'Peer Review', 'peer', { a: 25, w: 4, role: 'Peer Reviewer' }),
        N('d1', 'decision', 'Peer review passed?', 'peer', { e: null }),
        N('t3', 'approval', 'Acceptance Review', 'acc', { a: 20, w: 6, role: 'Acceptance Reviewer' }),
        N('d2', 'decision', 'Accepted?', 'acc', { e: null }),
        N('e', 'end', 'Done', null),
      ],
      edges: [
        edge('s', 't1'),
        edge('t1', 'd0'),
        edge('d0', 't3', 'Yes', 15),
        edge('d0', 't2', 'No', 85),
        edge('t2', 'd1'),
        edge('d1', 't3', 'Yes', 80),
        edge('d1', 't1', 'No', 20, 2),
        edge('t3', 'd2'),
        edge('d2', 'e', 'Yes', 85),
        edge('d2', 't1', 'No', 15, 2),
      ],
    }),
  );
}

function mobileReleaseWorkflow(): Process {
  const D = [dept('eng', 'Engineering', 30), dept('qa', 'Quality assurance', 25), dept('rel', 'Release approver', 45)];
  return lay(
    makeProcess({
      name: 'EZOrder Play Store Release Workflow',
      category: 'Operations',
      description: 'Controlled mobile app release process covering candidate build, testing, documentation, approval, and publishing.',
      purpose: 'Release tested, documented, and approved mobile builds reliably.',
      scope: 'From preparing the release candidate to publishing the approved release.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 4 }),
      nodes: [
        N('s', 'start', 'Release planned', null),
        N('r1', 'activity', 'Prepare release candidate', 'eng', { a: 60, w: 0, role: 'Release Engineer' }),
        N('r2', 'activity', 'Test the application', 'qa', { a: 120, w: 4, role: 'QA Tester' }),
        N('d1', 'decision', 'Have tests passed?', 'qa', { e: null }),
        N('r3', 'document', 'Document test results and release notes', 'qa', { a: 30, w: 0, role: 'QA Tester' }),
        N('r4', 'approval', 'Submit release for approval', 'rel', { a: 15, w: 8, role: 'Release Approver' }),
        N('d2', 'decision', 'Has the release been approved?', 'rel', { e: null }),
        N('r5', 'system', 'Publish approved release', 'eng', { a: 20, w: 0, role: 'Release Engineer' }),
        N('e', 'end', 'Release live', null),
      ],
      edges: [
        edge('s', 'r1'),
        edge('r1', 'r2'),
        edge('r2', 'd1'),
        edge('d1', 'r3', 'Yes', 80),
        edge('d1', 'r1', 'No', 20, 2),
        edge('r3', 'r4'),
        edge('r4', 'd2'),
        edge('d2', 'r5', 'Yes', 90),
        edge('d2', 'r1', 'No', 10, 1),
        edge('r5', 'e'),
      ],
    }),
  );
}

function websiteChangeWorkflow(): Process {
  const D = [dept('web', 'Developer / Change Owner', 28), dept('rev', 'Reviewer / Approver', 40)];
  return lay(
    makeProcess({
      name: 'Website Change Approval Workflow',
      category: 'Operations',
      description: 'Simple request, preparation, review, approval, and publishing workflow for website updates.',
      purpose: 'Ensure all website changes are reviewed and approved before going live.',
      scope: 'From identifying a website change requirement through publication.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 16 }),
      nodes: [
        N('s', 'start', 'Change requirement identified', null),
        N('w1', 'activity', 'Prepare website change', 'web', { a: 45, w: 0, role: 'Developer / Change Owner' }),
        N('w2', 'approval', 'Review the change', 'rev', { a: 15, w: 4, role: 'Reviewer / Approver' }),
        N('d1', 'decision', 'Approved for publication?', 'rev', { e: null }),
        N('w3', 'system', 'Publish approved change', 'web', { a: 10, w: 0, role: 'Developer / Change Owner' }),
        N('e', 'end', 'Change published', null),
      ],
      edges: [
        edge('s', 'w1'),
        edge('w1', 'w2'),
        edge('w2', 'd1'),
        edge('d1', 'w3', 'Yes', 85),
        edge('d1', 'w1', 'No', 15, 2),
        edge('w3', 'e'),
      ],
    }),
  );
}

function clientIntakeWorkflow(): Process {
  const D = [dept('biz', 'Business development', 30), dept('proj', 'Project team', 35), dept('lead', 'Approver', 50)];
  return lay(
    makeProcess({
      name: 'New Client Project Intake and Kickoff',
      category: 'Sales',
      description: 'How a prospective client enquiry is qualified, scoped, proposed, approved, and kicked off.',
      purpose: 'Turn suitable enquiries into clearly scoped, approved projects.',
      scope: 'From receiving a new enquiry through scheduling the project kickoff.',
      departments: D,
      settings: defaultSettings({ monthlyVolume: 12 }),
      nodes: [
        N('s', 'start', 'Enquiry received', null),
        N('c1', 'activity', 'Review initial requirements', 'biz', { a: 30, w: 2, role: 'Prospective Client Contact' }),
        N('d1', 'decision', 'Is the enquiry suitable?', 'biz', { e: null }),
        N('c2', 'activity', 'Scope the project', 'proj', { a: 90, w: 4, role: 'Project Team' }),
        N('d2', 'decision', 'Is the proposed scope accepted?', 'proj', { e: null }),
        N('c3', 'document', 'Prepare proposal', 'biz', { a: 60, w: 2, role: 'Business Development' }),
        N('c4', 'approval', 'Submit proposal for approval', 'lead', { a: 20, w: 8, role: 'Approver' }),
        N('d3', 'decision', 'Has the proposal been approved?', 'lead', { e: null }),
        N('d4', 'decision', 'Will the proposal be revised?', 'biz', { e: null }),
        N('c5', 'activity', 'Schedule project kickoff', 'proj', { a: 30, w: 4, role: 'Project Team' }),
        N('e1', 'end', 'Project kicked off', null),
        N('e2', 'end', 'Enquiry closed', null),
      ],
      edges: [
        edge('s', 'c1'),
        edge('c1', 'd1'),
        edge('d1', 'c2', 'Yes', 75),
        edge('d1', 'e2', 'No', 25),
        edge('c2', 'd2'),
        edge('d2', 'c3', 'Yes', 85),
        edge('d2', 'c2', 'No', 15, 2),
        edge('c3', 'c4'),
        edge('c4', 'd3'),
        edge('d3', 'c5', 'Yes', 80),
        edge('d3', 'd4', 'No', 20),
        edge('d4', 'c3', 'Yes', 50, 2),
        edge('d4', 'e2', 'No', 50),
        edge('c5', 'e1'),
      ],
    }),
  );
}

export const TEMPLATES: TemplateInfo[] = [
  { id: 'task-review', name: 'Trello Task Review Flow', category: 'Operations', summary: 'In Progress, Peer Review, Acceptance Review and Done with priority shortcut and feedback loops.', complexity: 'Moderate', build: taskReviewWorkflow },
  { id: 'mobile-release', name: 'EZOrder Play Store Release Workflow', category: 'Operations', summary: 'Release candidate preparation, testing, documentation, approval and publishing.', complexity: 'Moderate', build: mobileReleaseWorkflow },
  { id: 'website-change', name: 'Website Change Approval Workflow', category: 'Operations', summary: 'Prepare, review, approve and publish website updates with a revision loop.', complexity: 'Simple', build: websiteChangeWorkflow },
  { id: 'client-intake', name: 'New Client Project Intake and Kickoff', category: 'Sales', summary: 'Qualify enquiry, scope project, prepare proposal, approve and schedule kickoff.', complexity: 'Detailed', build: clientIntakeWorkflow },
  { id: 'purchase', name: 'Purchase approval', category: 'Procurement', summary: 'Purchase request to purchase order, with quotations, budget check and management approval.', complexity: 'Detailed', build: purchaseCurrent },
  { id: 'sales-order', name: 'Sales order fulfilment', category: 'Sales', summary: 'Order entry, credit check, picking, delivery and invoicing.', complexity: 'Moderate', build: salesOrder },
  { id: 'invoice', name: 'Invoice approval', category: 'Finance', summary: 'Supplier invoice registration, three-way matching and approvals.', complexity: 'Moderate', build: invoiceApproval },
  { id: 'receiving', name: 'Warehouse receiving', category: 'Logistics', summary: 'Unloading, inspection, stock update and put-away.', complexity: 'Moderate', build: warehouseReceiving },
  { id: 'onboarding', name: 'Employee onboarding', category: 'Human resources', summary: 'Contract, parallel IT, equipment and payroll set-up, induction.', complexity: 'Simple', build: onboarding },
  { id: 'enquiry', name: 'Customer enquiry to quotation', category: 'Sales', summary: 'Enquiry logging, costing and quotation approval.', complexity: 'Simple', build: enquiryToQuote },
  ...[
    ['Supplier quotation comparison', 'Procurement'],
    ['Supplier onboarding', 'Procurement'],
    ['Production order', 'Manufacturing'],
    ['Quality inspection', 'Manufacturing'],
    ['Maintenance request', 'Manufacturing'],
    ['Accounts receivable', 'Finance'],
    ['Monthly financial closing', 'Finance'],
    ['Shipment booking', 'Logistics'],
    ['Import documentation', 'Logistics'],
    ['Leave approval', 'Human resources'],
    ['Restaurant order fulfilment', 'Retail and hospitality'],
    ['Customer complaint resolution', 'Retail and hospitality'],
    ['Student admissions', 'Education'],
    ['Proposal preparation', 'Professional services'],
  ].map(([name, category]) => ({ id: `planned-${name}`, name, category, summary: '', complexity: 'Simple' as const, planned: true })),
];

/** Give a built template fresh ids for nodes/edges are kept; the process gets a new id. */
export function instantiate(t: TemplateInfo): Process {
  const p = t.build!();
  return { ...p, id: uid('p'), createdAt: Date.now(), updatedAt: Date.now() };
}

/** The flagship demonstration: a linked current/proposed pair. */
export function flagshipPair(): [Process, Process] {
  const c = purchaseCurrent();
  const pr = purchaseProposed();
  c.id = 'demo-current';
  pr.id = 'demo-proposed';
  c.isDemo = pr.isDemo = true;
  c.proposedId = pr.id;
  pr.baseId = c.id;
  c.finance = demoFinance();
  c.scenarios = scenarioDefaults();
  return [c, pr];
}
