import { describe, expect, it } from 'vitest';
import { EMPTY_ENTRY_FORM, entryFormSchema, entryToForm, toEntryFields } from './entryFormSchema';
import { pastedLines } from './rows';

const valid = {
  ...EMPTY_ENTRY_FORM,
  name: 'Brake pads worn',
  categoryId: 'c1',
  suggestedPriority: 'HIGH',
  symptoms: 'Squeals when braking',
  steps: [{ text: 'Replace the pads' }],
};

describe('guide editor fields', () => {
  it('keeps each part line id and drops empty rows (AC-22)', () => {
    const fields = toEntryFields(
      entryFormSchema.parse({
        ...valid,
        parts: [
          { partId: 'p1', text: 'Brake pad set', quantity: '2', partNumber: '', cost: '1250.50' },
          { text: '  ', quantity: '1', partNumber: '', cost: '' },
        ],
      }),
    );
    expect(fields.parts).toEqual([{ id: 'p1', name: 'Brake pad set', quantity: 2, partNumber: null, estimatedUnitCost: 1250.5 }]);
    expect(fields.componentId).toBeNull();
  });

  it('refuses a bad quantity or cost, and a number with no name', () => {
    const result = entryFormSchema.safeParse({ ...valid, parts: [{ text: '', quantity: '0', partNumber: 'A-1', cost: '0' }] });
    expect(result.error?.issues.map((i) => i.path.join('.'))).toEqual(['parts.0.text', 'parts.0.quantity', 'parts.0.cost']);
  });

  it('reads a draft back into the form', () => {
    const form = entryToForm({
      name: valid.name,
      category: { id: 'c1', name: 'Brakes', isActive: true },
      component: { id: 'k1', name: 'Brake pads', isActive: true },
      suggestedPriority: 'HIGH',
      estimatedHours: 1.5,
      safetyNotes: null,
      symptoms: valid.symptoms,
      descriptionTemplate: null,
      steps: [{ position: 1, text: 'Replace the pads' }],
      parts: [{ id: 'p1', position: 1, name: 'Brake pad set', quantity: 2, partNumber: null, estimatedUnitCost: null }],
      appliesTo: { truckModels: [], trucks: [] },
    });
    expect(form).toMatchObject({ componentId: 'k1', estimatedHours: '1.5', parts: [{ partId: 'p1', quantity: '2', cost: '' }] });
  });

  it('splits a pasted list into rows', () => {
    expect(pastedLines('1. Lift the truck\n\n- Remove wheel\r\n12 mm socket')).toEqual(['Lift the truck', 'Remove wheel', '12 mm socket']);
  });
});
