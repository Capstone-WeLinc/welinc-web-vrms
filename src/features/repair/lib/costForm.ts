import { z } from 'zod';
import type { UpdateCostsPayload } from '../../../lib/api/repairApi';
import type { RepairTicket } from '../../../types';

// Spec 0004, AC-21: the costs form's checks, its starting values, its total and what it sends.

const AMOUNT = /^\d+(\.\d{1,2})?$/;
const amount = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .regex(AMOUNT, 'Enter an amount of 0 or more, with up to 2 decimals.');

/** The most a shop job may cost, as the server has it (spec 0038, 0003 AC-32). */
const MAX_SHOP_COST = 10_000_000;

const partSchema = z.object({
  description: z.string().trim().min(1, 'Enter a description.').max(200, 'Keep it to 200 characters or fewer.'),
  unitCost: amount('unit cost'),
  quantity: z.string().trim().regex(/^[1-9]\d*$/, 'Enter a whole number of 1 or more.'),
  // Carried through untouched, so editing costs by hand keeps the guide link (spec 0044, AC-24).
  knowledgeEntryPartId: z.string().optional(),
  // The Parts list link (spec 0051, AC-12); editing the name sets it again, anything else keeps it.
  partId: z.string().optional(),
});

function shopCostProblem(value: string): string | null {
  const parsed = amount('outside shop cost').safeParse(value);
  if (!parsed.success) return parsed.error.issues[0].message;
  if (toNumber(value) <= 0) return 'Enter an amount of more than 0.';
  return toNumber(value) > MAX_SHOP_COST ? 'Enter an amount of 10,000,000 or less.' : null;
}

// Only the active mode is checked: hidden item rows never block a lump sum save, and the other way round.
export const costsSchema = z
  .object({
    mode: z.enum(['lump', 'itemized']),
    partsCost: z.string(),
    laborCost: amount('labor cost'),
    /** The form offers the shop cost (`can.editShopCost`); without it the field is neither checked nor sent. */
    editsShopCost: z.boolean(),
    outsourcedCost: z.string(),
    parts: z.array(z.object({ description: z.string(), unitCost: z.string(), quantity: z.string(), knowledgeEntryPartId: z.string().optional(), partId: z.string().optional() })),
  })
  .superRefine((values, ctx) => {
    const shopProblem = values.editsShopCost ? shopCostProblem(values.outsourcedCost) : null;
    if (shopProblem) ctx.addIssue({ code: 'custom', path: ['outsourcedCost'], message: shopProblem });
    if (values.mode === 'lump') {
      const parsed = amount('parts cost').safeParse(values.partsCost);
      if (!parsed.success) ctx.addIssue({ code: 'custom', path: ['partsCost'], message: parsed.error.issues[0].message });
      return;
    }
    if (values.parts.length === 0) ctx.addIssue({ code: 'custom', path: ['parts'], message: 'Add at least one part.' });
    values.parts.forEach((part, index) => {
      const parsed = partSchema.safeParse(part);
      parsed.error?.issues.forEach((issue) =>
        ctx.addIssue({ code: 'custom', path: ['parts', index, ...issue.path], message: issue.message }),
      );
    });
  });

type PartValues = z.infer<typeof partSchema>;
export type CostValues = z.infer<typeof costsSchema>;

export const EMPTY_PART: PartValues = { description: '', unitCost: '', quantity: '1' };

export function toNumber(value: string | undefined) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** The form as the ticket has it now. */
export function formValues(ticket: RepairTicket): CostValues {
  const parts = ticket.repairParts ?? [];
  const itemized = ticket.isLumpSum === false && parts.length > 0;
  return {
    mode: itemized ? 'itemized' : 'lump',
    partsCost: ticket.partsCost != null && !itemized ? String(ticket.partsCost) : '',
    laborCost: ticket.laborCost != null ? String(ticket.laborCost) : '',
    editsShopCost: ticket.can.editShopCost === true,
    outsourcedCost: ticket.outsourcedCost != null ? String(ticket.outsourcedCost) : '',
    parts: itemized
      ? parts.map((p) => ({
          description: p.description,
          unitCost: String(p.unitCost),
          quantity: String(p.quantity),
          knowledgeEntryPartId: p.knowledgeEntryPartId ?? undefined,
          partId: p.partId ?? undefined,
        }))
      : [EMPTY_PART],
  };
}

/** True when the ticket's saved costs are no longer the ones the person was shown. */
export function costsChanged(shown: CostValues, ticket: RepairTicket): boolean {
  return JSON.stringify(shown) !== JSON.stringify(formValues(ticket));
}

/** Parts, labor and what the outside shops charged (spec 0038, AC-6), as the form stands. */
export function formTotal(values: Pick<CostValues, 'mode' | 'partsCost' | 'laborCost' | 'parts'>, shopCost: number): number {
  const parts =
    values.mode === 'lump'
      ? toNumber(values.partsCost)
      : values.parts.reduce((sum, p) => sum + toNumber(p.unitCost) * Math.floor(toNumber(p.quantity)), 0);
  return parts + toNumber(values.laborCost) + shopCost;
}

export function costsPayload(values: CostValues, lastUpdatedAt: string): UpdateCostsPayload {
  return {
    isLumpSum: values.mode === 'lump',
    laborCost: toNumber(values.laborCost),
    ...(values.editsShopCost && { outsourcedCost: toNumber(values.outsourcedCost) }),
    lastUpdatedAt,
    ...(values.mode === 'lump'
      ? { partsCost: toNumber(values.partsCost) }
      : {
          parts: values.parts.map((p) => ({
            description: p.description.trim(),
            unitCost: toNumber(p.unitCost),
            quantity: Number(p.quantity),
            knowledgeEntryPartId: p.knowledgeEntryPartId,
            partId: p.partId,
          })),
        }),
  };
}
