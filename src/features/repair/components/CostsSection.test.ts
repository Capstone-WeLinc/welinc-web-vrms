import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import type { RepairTicket } from '../../../types';
import { CostForm } from './CostsSection';

const CAN = ticket().can;
const shopTicket = (over: Partial<RepairTicket> = {}) =>
  ticket({
    status: 'CLOSED',
    isUnlocked: true,
    isLumpSum: true,
    partsCost: 3000,
    laborCost: 1000,
    outsourcedCost: 8000,
    totalCost: 12000,
    can: { ...CAN, editCosts: true, editShopCost: true },
    ...over,
  });

const render = (item: RepairTicket) =>
  renderToStaticMarkup(
    createElement(CostForm, { ticket: item, onSaved: () => {}, onReload: async () => null, onClose: () => {} }),
  );

describe('the costs form’s outside shop cost (spec 0038, 0003 AC-39)', () => {
  it('shows it, filled in, when the server lets the caller correct it', () => {
    const html = render(shopTicket());
    expect(html).toContain('Outside shop cost (₱)');
    expect(html).toContain('value="8000"');
    expect(html).toContain('₱12,000.00');
  });

  it('hides it without the flag, as from an older server or on a ticket with no shop job, and still counts it in the total', () => {
    const html = render(shopTicket({ can: { ...CAN, editCosts: true } }));
    expect(html).not.toContain('Outside shop cost');
    expect(html).toContain('₱12,000.00');
    expect(render(shopTicket({ outsourcedCost: undefined, can: { ...CAN, editCosts: true } }))).toContain('₱4,000.00');
  });
});

describe('the costs form’s part names (spec 0051, AC-13)', () => {
  it('shows each line’s name in the part picker, under its label', () => {
    const html = render(
      shopTicket({
        isLumpSum: false,
        repairParts: [{ id: 'a', description: 'Front brake pad set', unitCost: 250, quantity: 2, subtotal: 500, partId: 'p1' }],
      }),
    );
    const input = html.match(/<input[^>]*role="combobox"[^>]*>/)?.[0] ?? '';
    expect(input).toContain('value="Front brake pad set"');
    expect(input).toContain('name="parts.0.description"');
    const id = input.match(/ id="([^"]+)"/)?.[1];
    expect(html).toContain(`for="${id}"`);
    expect(html).not.toContain('Not in the parts list');
  });
});
