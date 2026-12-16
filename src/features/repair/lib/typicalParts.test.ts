import { describe, expect, it } from 'vitest';
import { choiceErrors, partChoices, typicalPartsPayload } from './typicalParts';

const line = { id: 'l1', name: 'Master cylinder', quantity: 1, partNumber: null, usualUnitCost: 2500, alreadyAdded: false };

describe('typical parts', () => {
  it('leaves a line already on the ticket unticked and requires a cost', () => {
    const [fresh, added, unpriced] = partChoices([line, { ...line, id: 'l2', alreadyAdded: true }, { ...line, id: 'l3', usualUnitCost: null }]);
    expect([fresh.checked, added.checked, unpriced.unitCost]).toEqual([true, false, '']);
    expect(choiceErrors(unpriced).unitCost).toBeDefined();
    expect(choiceErrors(added)).toEqual({});
  });

  it('keeps the current rows with their guide and Parts list links and the labor cost', () => {
    const payload = typicalPartsPayload(
      { laborCost: 800, updatedAt: 't', repairParts: [{ id: 'p', description: 'Seal', unitCost: 50, quantity: 2, subtotal: 100, knowledgeEntryPartId: 'l9', partId: 'p-seal' }] },
      partChoices([line]),
    );
    expect(payload.laborCost).toBe(800);
    expect(payload.parts).toEqual([
      { description: 'Seal', unitCost: 50, quantity: 2, knowledgeEntryPartId: 'l9', partId: 'p-seal' },
      { description: 'Master cylinder', unitCost: 2500, quantity: 1, knowledgeEntryPartId: 'l1' },
    ]);
  });
});
