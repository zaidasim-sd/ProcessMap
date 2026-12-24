import { useState } from 'react';
import { I } from '../components/Icons';
import { Chips, DurationField, NumField, SelectField, TextField, Toggle } from '../components/ui';
import { uid } from '../engine/build';
import { nodeOwn, rateFor } from '../engine/calc';
import { autoLayout } from '../engine/layout';
import type { Department, NodeType, Process, ProcessEdge, ProcessNode, WorkMode } from '../engine/types';
import { IMPROVEMENT_TAGS, NODE_TYPE_LABEL, SYSTEM_OPTIONS } from '../engine/types';
import { CURRENCIES, fmtDuration, fmtHours, fmtMoney, toMinutes } from '../engine/units';
import { updateProcess } from '../store';
import type { Analysis } from '../useAnalysis';

const sym = (p: Process) => (p.settings.currency === 'CUSTOM' ? p.settings.customCurrencySymbol || '¤' : p.settings.currency);

export function updNode(p: Process, id: string, patch: Partial<ProcessNode>, key?: string) {
  updateProcess(p.id, (x) => ({ ...x, nodes: x.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }), { coalesce: key ? `${id}.${key}` : undefined });
}
export function updEdge(p: Process, id: string, patch: Partial<ProcessEdge>, key?: string) {
  updateProcess(p.id, (x) => ({ ...x, edges: x.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)) }), { coalesce: key ? `${id}.${key}` : undefined });
}

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`psec${open ? ' open' : ''}`}>
      <button className="psec-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{title}</span>
        <I.chevronDown size={15} />
      </button>
      {open && <div className="psec-body">{children}</div>}
    </section>
  );
}

const TYPE_OPTIONS: NodeType[] = ['activity', 'decision', 'approval', 'waiting', 'document', 'system', 'external', 'start', 'end', 'annotation'];

function DeptSelect({ p, node }: { p: Process; node: ProcessNode }) {
  return (
    <SelectField
      label="Responsible department"
      value={node.departmentId || ''}
      options={[{ value: '', label: 'Not assigned' }, ...p.departments.map((d) => ({ value: d.id, label: d.name }))]}
      onChange={(v) => updNode(p, node.id, { departmentId: v || null })}
    />
  );
}

export function NodeProperties({ p, node, a, onDelete, onDuplicate }: { p: Process; node: ProcessNode; a: Analysis; onDelete: () => void; onDuplicate: () => void }) {
  const [adv, setAdv] = useState(false);
  const hpd = p.settings.workingHoursPerDay;
  const isWork = !['start', 'end', 'annotation', 'decision'].includes(node.type);
  const c = a.r.contributions.get(node.id);
  const own = nodeOwn(p, node);
  const rate = rateFor(p, node);
  const deptRate = p.departments.find((d) => d.id === node.departmentId)?.hourlyRate ?? p.settings.defaultHourlyRate;
  const missing = a.missingByNode.get(node.id) || [];
  const outs = p.edges.filter((e) => e.source === node.id);
  const backIds = new Set(a.r.graph.backEdges.map((e) => e.id));
  const name = (id: string) => p.nodes.find((n) => n.id === id)?.label || 'step';

  return (
    <div className="props">
      <div className="props-title">
        <span className={`type-dot t-${node.type}`} />
        <span>{NODE_TYPE_LABEL[node.type]}</span>
      </div>
      {node.meta?.aiSuggested === 'true' && <div className="notice amber ai-estimate-notice"><strong>AI-suggested step</strong><span>Review the wording and path. Any entered times are estimates from the description; blank values mean unknown.</span></div>}
      <Section title="Basic information">
        <TextField label={node.type === 'annotation' ? 'Note' : node.type === 'decision' ? 'Decision question' : 'Name'} value={node.label} placeholder={node.type === 'decision' ? 'Has the request been approved?' : 'For example Review request'} multiline={node.type === 'annotation'} onChange={(v) => updNode(p, node.id, { label: v }, 'label')} />
        {node.type !== 'annotation' && node.type !== 'start' && node.type !== 'end' && <TextField label="Owner" value={node.role || ''} placeholder="For example, Request reviewer" onChange={(v) => updNode(p, node.id, { role: v }, 'role')} />}
        {isWork && (
          <>
            <DurationField label="Active time" hint="Time someone actively works on one request." value={node.active} onChange={(d) => updNode(p, node.id, { active: d }, 'active')} />
            <DurationField label="Waiting time" hint="Queue or delay before the step completes. Not labour." value={node.waiting} onChange={(d) => updNode(p, node.id, { waiting: d }, 'waiting')} />
          </>
        )}
      </Section>

      {node.type === 'decision' && (
        <Section title="Decision branches (Yes / No)">
          {outs.length === 0 && <p className="muted">Use Connect steps to connect this decision to two destinations. New branches are labelled <strong>Yes</strong> and <strong>No</strong> in order.</p>}
          {outs.length === 1 && <p className="hint err">Connect one more destination for the missing <strong>{(outs[0].label || '').toLowerCase() === 'yes' ? 'No' : 'Yes'}</strong> outcome.</p>}
          {outs.map((e) => (
            <div key={e.id} className="path-row">
              <div className="path-to">
                to <strong>{name(e.target)}</strong>
                {backIds.has(e.id) && <span className="tag">Loop back</span>}
              </div>
              <div className="grid2">
                <TextField label="Label" value={e.label || ''} placeholder="Yes / No" onChange={(v) => updEdge(p, e.id, { label: v }, 'label')} />
                <NumField label="Probability" suffix="%" max={100} value={e.probability} onChange={(v) => updEdge(p, e.id, { probability: v }, 'prob')} />
              </div>
              {backIds.has(e.id) && <NumField label="Maximum repeats" min={1} max={20} step={1} value={e.maxIterations} hint="Needed to calculate a loop." onChange={(v) => updEdge(p, e.id, { maxIterations: v === null ? null : Math.round(v) }, 'max')} />}
            </div>
          ))}
          {outs.length > 1 && (
            <p className={`total-line${Math.abs(outs.reduce((s, e) => s + (e.probability ?? 0), 0) - 100) > 0.01 ? ' warn' : ''}`}>
              Total {outs.reduce((s, e) => s + (e.probability ?? 0), 0)}% · must total 100% for an expected-value result
            </p>
          )}
        </Section>
      )}

      <Section title="More details" defaultOpen={false}>
        <SelectField label="Step type" value={node.type} options={TYPE_OPTIONS.map((t) => ({ value: t, label: NODE_TYPE_LABEL[t] }))} onChange={(v) => updNode(p, node.id, { type: v as NodeType })} />
        {node.type !== 'annotation' && node.type !== 'start' && node.type !== 'end' && (
          <>
            <DeptSelect p={p} node={node} />
            <TextField label="Description" value={node.description || ''} multiline onChange={(v) => updNode(p, node.id, { description: v }, 'desc')} />
          </>
        )}
        {isWork && (
          <>
            <div className="grid2">
              <NumField label="Employees involved" step={1} value={node.employees} onChange={(v) => updNode(p, node.id, { employees: v }, 'emp')} />
              <NumField
                label="Hourly labour cost"
                prefix={sym(p)}
                value={node.hourlyRate}
                placeholder={deptRate !== null && deptRate !== undefined ? `${deptRate} (department)` : 'Not set'}
                onChange={(v) => updNode(p, node.id, { hourlyRate: v }, 'rate')}
              />
            </div>
            <NumField label="Other direct cost per execution" prefix={sym(p)} value={node.otherCost} hint="Fees, materials, courier and similar." onChange={(v) => updNode(p, node.id, { otherCost: v }, 'oc')} />
            {missing.length > 0 && (
              <div className="notice amber">
                <I.info size={16} />
                <span>Missing for a complete estimate: {missing.join(', ')}.</span>
              </div>
            )}
            <button className="link-btn" aria-expanded={adv} onClick={() => setAdv(!adv)}>
              {adv ? 'Hide' : 'Show'} advanced assumptions
            </button>
            {adv && (
              <div className="adv">
                <div className="grid2">
                  <NumField label="Rework probability" suffix="%" max={100} value={node.reworkProbability} onChange={(v) => updNode(p, node.id, { reworkProbability: v }, 'rp')} />
                  <NumField label="Error rate" suffix="%" max={100} value={node.errorRate} hint="For reference only." onChange={(v) => updNode(p, node.id, { errorRate: v }, 'err')} />
                </div>
                <DurationField label="Rework duration" value={node.reworkDuration} onChange={(d) => updNode(p, node.id, { reworkDuration: d }, 'rd')} />
                <NumField label="Capacity per day" step={1} value={node.capacityPerDay} hint="How many requests this step can complete in one working day." onChange={(v) => updNode(p, node.id, { capacityPerDay: v }, 'cap')} />
                <Toggle label="Employees are occupied while waiting" desc="Counts waiting time as labour. Rarely appropriate." checked={!!node.occupiedWhileWaiting} onChange={(v) => updNode(p, node.id, { occupiedWhileWaiting: v })} />
                <TextField label="Reference" value={node.reference || ''} placeholder="Procedure or form number" onChange={(v) => updNode(p, node.id, { reference: v }, 'ref')} />
              </div>
            )}
          </>
        )}
      </Section>

      {isWork && (
        <Section title="Systems and work mode" defaultOpen={false}>
          <Chips label="Tools used at this step" options={SYSTEM_OPTIONS.map((s) => ({ id: s, label: s }))} value={node.systems} onChange={(v) => updNode(p, node.id, { systems: v })} />
          <SelectField<WorkMode>
            label="How the work is done"
            value={node.mode}
            options={[
              { value: 'manual', label: 'Manual' },
              { value: 'system-assisted', label: 'System-assisted' },
              { value: 'automated', label: 'Automated' },
            ]}
            onChange={(v) => updNode(p, node.id, { mode: v })}
          />
        </Section>
      )}
      {isWork && (
        <Section title="Improvement notes" defaultOpen={false}>
          <Chips label="Observed at this step" options={IMPROVEMENT_TAGS} value={node.tags} onChange={(v) => updNode(p, node.id, { tags: v })} />
          <p className="fine">Notes inform the analysis. ProcessMap does not assume that manual work should be automated.</p>
        </Section>
      )}

      {isWork && (
        <Section title="How this step is calculated" defaultOpen={false}>
          <dl className="calc-trace">
            <dt>Active time</dt>
            <dd>
              {fmtDuration(toMinutes(node.active, hpd), hpd)}
              {node.reworkProbability ? ` + ${node.reworkProbability}% × rework ${fmtDuration(toMinutes(node.reworkDuration, hpd), hpd)}` : ''}
            </dd>
            <dt>Waiting time</dt>
            <dd>{fmtDuration(toMinutes(node.waiting, hpd), hpd)}</dd>
            <dt>Labour effort</dt>
            <dd>
              {fmtHours(own.active / 60)} × {node.employees ?? '?'} {node.employees === 1 ? 'person' : 'people'} = {fmtHours(own.labourMin / 60)}
            </dd>
            <dt>Labour cost</dt>
            <dd>
              {fmtHours(own.labourMin / 60)} × {rate === null ? 'rate not set' : `${fmtMoney(rate, p.settings)}/h`} = {fmtMoney(own.labourCost, p.settings)}
            </dd>
            <dt>Cost per execution</dt>
            <dd>{fmtMoney(own.labourCost + own.otherCost, p.settings)}</dd>
            <dt>Executions per request</dt>
            <dd>{c ? (c.weight === null ? 'Depends on branch probabilities' : c.weight.toFixed(2)) : 'Not on the calculated path'}</dd>
          </dl>
        </Section>
      )}

      <div className="props-actions">
        <button className="btn ghost sm" onClick={onDuplicate}>
          <I.duplicate size={15} /> Duplicate
        </button>
        <button className="btn ghost sm danger" onClick={onDelete}>
          <I.trash size={15} /> Delete
        </button>
      </div>
    </div>
  );
}

export function EdgeProperties({ p, edge, a, onDelete }: { p: Process; edge: ProcessEdge; a: Analysis; onDelete: () => void }) {
  const src = p.nodes.find((n) => n.id === edge.source);
  const tgt = p.nodes.find((n) => n.id === edge.target);
  const back = a.r.graph.backEdges.some((e) => e.id === edge.id);
  const fromDecision = src?.type === 'decision';
  return (
    <div className="props">
      <div className="props-title">
        <span>Connection</span>
      </div>
      <p className="muted">
        From <strong>{src?.label}</strong> to <strong>{tgt?.label}</strong>
      </p>
      <TextField label="Label" value={edge.label || ''} placeholder={fromDecision ? 'Yes / No' : 'Optional'} onChange={(v) => updEdge(p, edge.id, { label: v }, 'label')} />
      {(fromDecision || back) && <NumField label="Probability of this path" suffix="%" max={100} value={edge.probability} onChange={(v) => updEdge(p, edge.id, { probability: v }, 'prob')} />}
      {back && (
        <>
          <div className="notice">
            <I.info size={16} />
            <span>This connection loops back to an earlier step. It is calculated as bounded rework.</span>
          </div>
          <NumField label="Maximum repeats" min={1} max={20} step={1} value={edge.maxIterations} onChange={(v) => updEdge(p, edge.id, { maxIterations: v === null ? null : Math.round(v) }, 'max')} />
        </>
      )}
      <div className="props-actions">
        <button className="btn ghost sm danger" onClick={onDelete}>
          <I.trash size={15} /> Delete connection
        </button>
      </div>
    </div>
  );
}

export function MultiProperties({ p, ids, onDelete, onDuplicate }: { p: Process; ids: string[]; onDelete: () => void; onDuplicate: () => void }) {
  return (
    <div className="props">
      <div className="props-title">
        <span>{ids.length} items selected</span>
      </div>
      <SelectField
        label="Assign to department"
        value=""
        options={[{ value: '', label: 'Choose…' }, ...p.departments.map((d) => ({ value: d.id, label: d.name }))]}
        onChange={(v) => v && updateProcess(p.id, (x) => ({ ...x, nodes: x.nodes.map((n) => (ids.includes(n.id) && !['start', 'end', 'annotation'].includes(n.type) ? { ...n, departmentId: v } : n)) }))}
      />
      <div className="props-actions">
        <button className="btn ghost sm" onClick={onDuplicate}>
          <I.duplicate size={15} /> Duplicate
        </button>
        <button className="btn ghost sm danger" onClick={onDelete}>
          <I.trash size={15} /> Delete
        </button>
      </div>
    </div>
  );
}

export function Departments({ p }: { p: Process }) {
  const setDepts = (fn: (d: Department[]) => Department[], key?: string) =>
    updateProcess(p.id, (x) => {
      const departments = fn(x.departments);
      const next = { ...x, departments };
      return x.settings.swimlanes && !key ? autoLayout(next) : next;
    }, { coalesce: key });
  return (
    <div className="depts">
      {p.departments.length === 0 && <p className="muted">No departments yet. Add the teams responsible for this process.</p>}
      <ul>
        {p.departments.map((d, i) => (
          <li key={d.id}>
            <input aria-label="Department name" value={d.name} onChange={(e) => setDepts((ds) => ds.map((x) => (x.id === d.id ? { ...x, name: e.target.value } : x)), `dn-${d.id}`)} />
            <div className="inputwrap rate" title="Hourly labour cost for this department">
              <span className="affix">{sym(p)}</span>
              <input
                aria-label={`${d.name} hourly labour cost`}
                inputMode="decimal"
                placeholder="rate/h"
                value={d.hourlyRate ?? ''}
                onChange={(e) => {
                  const t = e.target.value.trim();
                  const v = t === '' ? null : Number(t);
                  if (v === null || (!Number.isNaN(v) && v >= 0)) setDepts((ds) => ds.map((x) => (x.id === d.id ? { ...x, hourlyRate: v } : x)), `dr-${d.id}`);
                }}
              />
            </div>
            <button className="icon-btn sm" aria-label={`Move ${d.name} up`} disabled={i === 0} onClick={() => setDepts((ds) => { const c = [...ds]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; return c; })}>
              <I.chevron size={14} style={{ transform: 'rotate(-90deg)' }} />
            </button>
            <button className="icon-btn sm" aria-label={`Move ${d.name} down`} disabled={i === p.departments.length - 1} onClick={() => setDepts((ds) => { const c = [...ds]; [c[i + 1], c[i]] = [c[i], c[i + 1]]; return c; })}>
              <I.chevron size={14} style={{ transform: 'rotate(90deg)' }} />
            </button>
            <button
              className="icon-btn sm"
              aria-label={`Remove ${d.name}`}
              onClick={() =>
                updateProcess(p.id, (x) => ({ ...x, departments: x.departments.filter((y) => y.id !== d.id), nodes: x.nodes.map((n) => (n.departmentId === d.id ? { ...n, departmentId: null } : n)) }))
              }
            >
              <I.close size={14} />
            </button>
          </li>
        ))}
      </ul>
      <button className="btn ghost sm" onClick={() => setDepts((ds) => [...ds, { id: uid('d'), name: `Department ${ds.length + 1}`, hourlyRate: null }])}>
        <I.plus size={15} /> Add department
      </button>
    </div>
  );
}

export function ProcessProperties({ p }: { p: Process }) {
  const s = p.settings;
  const set = (patch: Partial<Process['settings']>, key?: string) => updateProcess(p.id, (x) => ({ ...x, settings: { ...x.settings, ...patch } }), { coalesce: key ? `set.${key}` : undefined });
  return (
    <div className="props">
      <div className="props-title">
        <span>Process</span>
      </div>
      <Section title="About this process">
        <TextField label="Process name" value={p.name} onChange={(v) => updateProcess(p.id, (x) => ({ ...x, name: v }), { coalesce: 'name' })} />
        <TextField label="Description" multiline value={p.description || ''} onChange={(v) => updateProcess(p.id, (x) => ({ ...x, description: v }), { coalesce: 'desc' })} />
        <TextField label="Category" value={p.category || ''} placeholder="For example Procurement" onChange={(v) => updateProcess(p.id, (x) => ({ ...x, category: v }), { coalesce: 'cat' })} />
      </Section>
      <Section title="Volume and costs">
        <NumField label="Requests per month" step={1} value={s.monthlyVolume} onChange={(v) => set({ monthlyVolume: v }, 'vol')} />
        <div className="grid2">
          <SelectField label="Currency" value={s.currency} options={CURRENCIES.map((c) => ({ value: c, label: c === 'CUSTOM' ? 'Other' : c }))} onChange={(v) => set({ currency: v })} />
          {s.currency === 'CUSTOM' ? (
            <TextField label="Currency symbol" value={s.customCurrencySymbol || ''} onChange={(v) => set({ customCurrencySymbol: v.slice(0, 4) }, 'sym')} />
          ) : (
            <NumField label="Default labour rate" prefix={sym(p)} suffix="/h" value={s.defaultHourlyRate} onChange={(v) => set({ defaultHourlyRate: v }, 'rate')} />
          )}
        </div>
        {s.currency === 'CUSTOM' && <NumField label="Default labour rate" prefix={sym(p)} suffix="/h" value={s.defaultHourlyRate} onChange={(v) => set({ defaultHourlyRate: v }, 'rate')} />}
        <p className="fine">Changing the currency changes formatting only. Values are not converted.</p>
      </Section>
      <Section title="Working time assumptions" defaultOpen={false}>
        <div className="grid2">
          <NumField label="Hours per business day" min={1} max={24} value={s.workingHoursPerDay} onChange={(v) => v !== null && set({ workingHoursPerDay: v }, 'hpd')} />
          <NumField label="Working days per month" min={1} max={31} value={s.workingDaysPerMonth} onChange={(v) => v !== null && set({ workingDaysPerMonth: v }, 'dpm')} />
        </div>
        <NumField label="Months in the annual period" min={1} max={24} step={1} value={s.periodMonths} onChange={(v) => v !== null && set({ periodMonths: v }, 'pm')} />
        <p className="fine">These are editable assumptions. Waiting and cycle times are measured in working time.</p>
      </Section>
      <Section title="Departments and swimlanes">
        <Toggle label="Show swimlanes" desc="Arrange steps in department bands." checked={s.swimlanes} onChange={(v) => updateProcess(p.id, (x) => autoLayout({ ...x, settings: { ...x.settings, swimlanes: v } }))} />
        <SelectField
          label="Layout direction"
          value={s.layout}
          options={[
            { value: 'horizontal', label: 'Left to right' },
            { value: 'vertical', label: 'Top to bottom' },
          ]}
          onChange={(v) => updateProcess(p.id, (x) => autoLayout({ ...x, settings: { ...x.settings, layout: v } }))}
        />
        <Departments p={p} />
      </Section>
    </div>
  );
}
