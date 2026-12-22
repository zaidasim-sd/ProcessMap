import { z } from 'zod';

export const DurationSchema = z.object({ value: z.number().nonnegative().nullable(), unit: z.enum(['min', 'h', 'd']) }).strict();
export const DraftSchema = z.object({
  steps: z.array(z.object({ id: z.string().min(1).max(40), type: z.enum(['activity','decision','approval','waiting','document','system','external']), label: z.string().min(1).max(100), description: z.string().max(400).optional(), owner: z.string().max(80).nullable(), department: z.string().max(80).nullable(), employees: z.number().nonnegative().nullable().optional(), hourlyRate: z.number().nonnegative().nullable().optional(), active: DurationSchema, waiting: DurationSchema, systems: z.array(z.string().max(60)).max(8), sourceQuote: z.string().max(240), estimatedTime: z.boolean() }).strict()).max(30),
  decisions: z.array(z.object({ stepId: z.string(), yesLabel: z.string().max(60), noLabel: z.string().max(60), yesTargetId: z.string().nullable(), noTargetId: z.string().nullable() }).strict()).max(20),
  connections: z.array(z.object({ sourceStepId: z.string(), targetStepId: z.string(), label: z.string().max(80).nullable() }).strict()).max(80),
  questions: z.array(z.string().max(200)).max(3),
}).strict();

export const ProposalSchema = z.object({ proposals: z.array(z.discriminatedUnion('kind', [
  z.object({ id:z.string(), kind:z.literal('add_step'), type:z.enum(['activity','decision','approval','waiting','document','system','external']), label:z.string().min(1), description:z.string().optional(), afterNodeId:z.string().optional(), department:z.string().nullable().optional(), role:z.string().nullable().optional(), employees:z.number().nonnegative().nullable().optional(), hourlyRate:z.number().nonnegative().nullable().optional(), active:DurationSchema.optional(), waiting:DurationSchema.optional(), systems:z.array(z.string()).optional() }),
  z.object({ id:z.string(), kind:z.literal('remove_step'), nodeId:z.string() }),
  z.object({ id:z.string(), kind:z.literal('update_step'), nodeId:z.string(), label:z.string().optional(), description:z.string().optional(), employees:z.number().nonnegative().nullable().optional(), hourlyRate:z.number().nonnegative().nullable().optional() }),
  z.object({ id:z.string(), kind:z.literal('set_time'), nodeId:z.string(), field:z.enum(['active','waiting']), value:z.number().nonnegative().nullable(), unit:z.enum(['min','h','d']) }),
  z.object({ id:z.string(), kind:z.literal('set_owner'), nodeId:z.string(), role:z.string().nullable().optional(), department:z.string().nullable().optional(), employees:z.number().nonnegative().nullable().optional(), hourlyRate:z.number().nonnegative().nullable().optional() }),
  z.object({ id:z.string(), kind:z.literal('add_connection'), source:z.string(), target:z.string(), label:z.string().optional() }),
  z.object({ id:z.string(), kind:z.literal('remove_connection'), edgeId:z.string() }),
])).max(20) }).strict();

export type Draft = z.infer<typeof DraftSchema>;

export function validateDraft(input: Draft): { draft: Draft; issues: string[] } {
  const issues: string[] = [];
  const ids = new Set<string>();
  const steps = input.steps.filter(step => {
    if (ids.has(step.id)) { issues.push(`Duplicate step identifier ${step.id} was removed.`); return false; }
    ids.add(step.id); return true;
  });
  const types = new Map(steps.map(step => [step.id, step.type]));
  const seen = new Set<string>();
  const connections = input.connections.filter(connection => {
    if (!ids.has(connection.sourceStepId) || !ids.has(connection.targetStepId) || connection.sourceStepId === connection.targetStepId) {
      issues.push('A connection with a missing or repeated endpoint was removed.'); return false;
    }
    const key = `${connection.sourceStepId}>${connection.targetStepId}`;
    if (seen.has(key)) { issues.push('A duplicate connection was removed.'); return false; }
    seen.add(key); return true;
  });
  const decisions = input.decisions.filter(decision => {
    if (types.get(decision.stepId) !== 'decision') { issues.push('A decision entry without a decision step was removed.'); return false; }
    return true;
  }).map(decision => ({ ...decision,
    yesTargetId: decision.yesTargetId && ids.has(decision.yesTargetId) ? decision.yesTargetId : null,
    noTargetId: decision.noTargetId && ids.has(decision.noTargetId) ? decision.noTargetId : null,
  }));
  const questions = issues.length ? [...input.questions.slice(0, 2), 'Please confirm the missing or unclear connections.'] : input.questions;
  return { draft: { ...input, steps, connections, decisions, questions }, issues };
}
