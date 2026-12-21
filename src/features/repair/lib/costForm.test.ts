import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { costsChanged, costsPayload, costsSchema, formTotal, formValues, type CostValues } from './costForm';

const CAN = ticket().can;
const AT = '2026-10-01T00:00:00.000Z';
const values = (over: Partial<CostValues> = {}): CostValues => ({
  ...formValues(
    ticket({ isLumpSum: true, partsCost: 3000, laborCost: 1000, outsourcedCost: 8000, can: { ...CAN, editCosts: true, editShopCost: true } }),
  ),
  ...over,
});
const problem = (over: Partial<CostValues>) => costsSchema.safeParse(values(over)).error?.issues[0]?.message ?? null;

describe('the Parts list link in the costs form (spec 0051, AC-12)', () => {
  it('goes back with every loaded line, through the form’s own check', () => {
    const line = { unitCost: 250, quantity: 2, subtotal: 500 };
    const loaded = formValues(
      ticket({
        isLumpSum: false,
        laborCost: 0,
        repairParts: [
          { id: 'a', description: 'Front brake pad set', ...line, partId: 'p1' },
          { id: 'b', description: 'Horn', ...line, partId: null },
        ],
      }),
    );
    const sent = costsPayload(costsSchema.parse(loaded), AT).parts;
    expect(sent?.map((p) => p.partId)).toEqual(['p1', undefined]);
  });
});

describe('the outside shop cost in the costs form (spec 0038, 0003 AC-39)', () => {
  it('starts from the stored cost and is sent with the save', () => {
    expect(values()).toMatchObject({ editsShopCost: true, outsourcedCost: '8000' });
    expect(costsPayload(values({ outsourcedCost: '9500.50' }), AT)).toEqual({
      isLumpSum: true,
      partsCost: 3000,
      laborCost: 1000,
      outsourcedCost: 9500.5,
      lastUpdatedAt: AT,
    });
  });

  it('is never sent or checked when the form doesn’t offer it', () => {
    const plain = values({ editsShopCost: false, outsourcedCost: '' });
    expect(costsPayload(plain, AT)).not.toHaveProperty('outsourcedCost');
    expect(costsSchema.safeParse(plain).success).toBe(true);
  });

  it('takes more than 0, up to 10,000,000, with 2 decimals', () => {
    expect(problem({ outsourcedCost: '0.01' })).toBeNull();
    expect(problem({ outsourcedCost: '10000000' })).toBeNull();
    expect(problem({ outsourcedCost: '' })).toBe('Enter the outside shop cost.');
    expect(problem({ outsourcedCost: '0' })).toBe('Enter an amount of more than 0.');
    expect(problem({ outsourcedCost: '10000000.01' })).toBe('Enter an amount of 10,000,000 or less.');
    expect(problem({ outsourcedCost: '1.234' })).toBe('Enter an amount of 0 or more, with up to 2 decimals.');
  });

  it('is checked for itemized costs too', () => {
    const parts = [{ description: 'Pads', unitCost: '250', quantity: '2' }];
    expect(problem({ mode: 'itemized', parts, outsourcedCost: '' })).toBe('Enter the outside shop cost.');
    expect(problem({ mode: 'itemized', parts })).toBeNull();
    expect(costsPayload(values({ mode: 'itemized', parts }), AT)).toMatchObject({
      isLumpSum: false,
      parts: [{ description: 'Pads', unitCost: 250, quantity: 2 }],
      outsourcedCost: 8000,
    });
  });

  it('adds to the total', () => {
    expect(formTotal(values(), 8000)).toBe(12000);
    expect(formTotal(values(), 0)).toBe(4000);
  });
});

describe('costs saved by someone else while the form is open', () => {
  const before = ticket({ isLumpSum: true, partsCost: 3000, laborCost: 1000 });

  it('counts only a change to the costs', () => {
    const shown = formValues(before);
    expect(costsChanged(shown, ticket({ isLumpSum: true, partsCost: 3000, laborCost: 1000, updatedAt: AT }))).toBe(false);
    expect(costsChanged(shown, ticket({ isLumpSum: true, partsCost: 3000, laborCost: 2500 }))).toBe(true);
  });
});
