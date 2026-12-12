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
