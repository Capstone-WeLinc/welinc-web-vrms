import type { Control } from 'react-hook-form';
import { z } from 'zod';
import type { EntryContent, EntryFields, RepairPriority } from '../../../lib/api/knowledgeApi';

// Spec 0007, AC-17 and AC-18. The limits match entry-fields.dto.ts in welinc-backend-vrms.

export const MAX_STEPS = 20;
export const MAX_PARTS = 20;
export const NAME_LIMIT = 100;
export const SYMPTOMS_LIMIT = 1000;
export const TEMPLATE_LIMIT = 1000;
export const SAFETY_LIMIT = 500;
export const STEP_LIMIT = 300;
export const PART_LIMIT = 100;
export const PART_NUMBER_LIMIT = 60;
const MAX_COST = 999_999.99;

export const EMPTY_PART_ROW = { text: '', quantity: '1', partNumber: '', cost: '' };

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

/**
 * Rows of a list: empty ones are dropped before the count is checked, and a row's own error
 * stays on that row. `none` is the message for no rows at all (null when none is fine).
 */
function rowList(opts: { min: number; max: number; none: string | null; tooMany: string; short: number; long: number; rowMessage: string }) {
  return z
    .array(z.object({ text: z.string() }))
    .superRefine((rows, ctx) => {
      let filled = 0;
      rows.forEach((row, index) => {
        const text = row.text.trim();
        if (!text) return;
        filled += 1;
        if (text.length < opts.short || text.length > opts.long) {
          ctx.addIssue({ code: 'custom', message: opts.rowMessage, path: [index, 'text'] });
        }
      });
      if (filled < opts.min && opts.none) ctx.addIssue({ code: 'custom', message: opts.none, path: [] });
      if (filled > opts.max) ctx.addIssue({ code: 'custom', message: opts.tooMany, path: [] });
    })
    .transform((rows) => rows.map((row) => row.text.trim()).filter(Boolean));
}

export const MAX_APPLIES = 10;

export const entryFormSchema = z.object({
  name: z.string().trim().min(3, 'Name must be 3 to 100 characters.').max(NAME_LIMIT, 'Name must be 3 to 100 characters.'),
  categoryId: z.string().min(1, 'Choose a category.'),
  suggestedPriority: z.string().refine((v) => (PRIORITIES as readonly string[]).includes(v), 'Choose a suggested priority.'),
  estimatedHours: z
    .string()
    .trim()
    .refine((v) => v === '' || (!Number.isNaN(Number(v)) && Number(v) >= 0.25 && Number(v) <= 200), 'Estimated hours must be 0.25 to 200.')
    .refine((v) => v === '' || Number.isInteger(Number(v) * 4), 'Estimated hours go in steps of 0.25.')
    .transform((v) => (v === '' ? null : Number(v))),
  symptoms: z.string().trim().min(10, 'Symptoms must be 10 to 1000 characters.').max(SYMPTOMS_LIMIT, 'Symptoms must be 10 to 1000 characters.'),
  descriptionTemplate: z.string().trim().max(TEMPLATE_LIMIT, 'The description template can be up to 1000 characters.'),
  safetyNotes: z.string().trim().max(SAFETY_LIMIT, 'Safety notes can be up to 500 characters.'),
  steps: rowList({
    min: 1,
    max: MAX_STEPS,
    none: 'Add at least one fix step.',
    tooMany: 'An entry can have up to 20 fix steps.',
    short: 3,
    long: STEP_LIMIT,
    rowMessage: 'Each fix step must be 3 to 300 characters.',
  }),
  componentId: z.string(),
  // Applies to (AC-39): both empty means All trucks.
  truckModels: z.array(z.object({ key: z.string(), label: z.string() })).max(MAX_APPLIES, 'Pick up to 10 truck models.'),
  trucks: z.array(z.object({ vehicleId: z.string(), plate: z.string(), model: z.string() })).max(MAX_APPLIES, 'Pick up to 10 trucks.'),
  // Empty rows are dropped on save; a row with anything typed must be complete (AC-22).
  parts: z
    .array(
      z.object({
        partId: z.string().optional(),
        text: z.string(),
        quantity: z.string(),
        partNumber: z.string(),
        cost: z.string(),
      }),
    )
    .superRefine((rows, ctx) => {
      let filled = 0;
      rows.forEach((row, index) => {
        const name = row.text.trim();
        if (!name && !row.partNumber.trim() && !row.cost.trim()) return;
        filled += 1;
        const issue = (key: string, message: string) => ctx.addIssue({ code: 'custom', message, path: [index, key] });
        if (name.length < 2 || name.length > PART_LIMIT) issue('text', 'Each part name must be 2 to 100 characters.');
        const quantity = Number(row.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) issue('quantity', 'Quantity is 1 to 99.');
        if (row.partNumber.trim().length > PART_NUMBER_LIMIT) issue('partNumber', 'Part number can be up to 60 characters.');
        const cost = row.cost.trim();
        if (cost && !(/^\d+(\.\d{1,2})?$/.test(cost) && Number(cost) >= 0.01 && Number(cost) <= MAX_COST)) {
          issue('cost', 'Unit cost is 0.01 to 999,999.99.');
        }
      });
      if (filled > MAX_PARTS) ctx.addIssue({ code: 'custom', message: 'A guide can have up to 20 parts.', path: [] });
    })
    .transform((rows) =>
      rows
        .filter((row) => row.text.trim())
        .map((row) => ({
          ...(row.partId ? { id: row.partId } : {}),
          name: row.text.trim(),
          quantity: Number(row.quantity),
          partNumber: row.partNumber.trim() || null,
          estimatedUnitCost: row.cost.trim() ? Number(row.cost) : null,
        })),
    ),
});

export type EntryFormInput = z.input<typeof entryFormSchema>;
export type EntryFormValues = z.output<typeof entryFormSchema>;
export type EntryFormControl = Control<EntryFormInput, unknown, EntryFormValues>;

export const EMPTY_ENTRY_FORM: EntryFormInput = {
  name: '',
  categoryId: '',
  componentId: '',
  truckModels: [],
  trucks: [],
  suggestedPriority: '',
  estimatedHours: '',
  symptoms: '',
  descriptionTemplate: '',
  safetyNotes: '',
  steps: [{ text: '' }],
  parts: [],
};

/** The editor's starting values for a guide or its draft. */
export function entryToForm(entry: EntryContent): EntryFormInput {
  return {
    name: entry.name,
    categoryId: entry.category.id,
    componentId: entry.component?.id ?? '',
    truckModels: entry.appliesTo.truckModels.map((m) => ({ key: `${m.make}|${m.model}`, label: m.label })),
    trucks: entry.appliesTo.trucks.map((t) => ({ vehicleId: t.vehicleId, plate: t.plate, model: t.model })),
    suggestedPriority: entry.suggestedPriority,
    estimatedHours: entry.estimatedHours == null ? '' : String(entry.estimatedHours),
    symptoms: entry.symptoms,
    descriptionTemplate: entry.descriptionTemplate ?? '',
    safetyNotes: entry.safetyNotes ?? '',
    steps: entry.steps.map((s) => ({ text: s.text })),
    parts: entry.parts.map((p) => ({
      partId: p.id,
      text: p.name,
      quantity: String(p.quantity),
      partNumber: p.partNumber ?? '',
      cost: p.estimatedUnitCost == null ? '' : String(p.estimatedUnitCost),
    })),
  };
}

/** The server's keys are the lowercased make and model and its label is "Make Model", so the typed spelling is cut back out of the label. */
export function splitModel({ key, label }: { key: string; label: string }) {
  const make = key.slice(0, key.indexOf('|'));
  return make ? { make: label.slice(0, make.length), model: label.slice(make.length + 1) } : { model: label };
}

export function toEntryFields(values: EntryFormValues): EntryFields {
  return {
    name: values.name,
    categoryId: values.categoryId,
    componentId: values.componentId || null,
    truckModels: values.truckModels.map(splitModel),
    vehicleIds: values.trucks.map((t) => t.vehicleId),
    suggestedPriority: values.suggestedPriority as RepairPriority,
    estimatedHours: values.estimatedHours,
    symptoms: values.symptoms,
    descriptionTemplate: values.descriptionTemplate || null,
    safetyNotes: values.safetyNotes || null,
    steps: values.steps,
    parts: values.parts,
  };
}
