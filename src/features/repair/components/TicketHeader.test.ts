import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { TicketHeader } from './TicketHeader';

describe('a cancelled retirement request (spec 0029, 0005 AC-28)', () => {
  it('says it was cancelled, not that VMMS declined it', () => {
    const cancelled = ticket({
      retirement: {
        status: 'CANCELLED',
        reason: 'Frame is bent',
        estimatedRepairCost: null,
        decisionReason: 'VMMMS could not take it',
        decidedAt: '2026-12-21T00:00:00.000Z',
      },
    });
    const header = createElement(TicketHeader, { ticket: cancelled });
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, header));
    expect(html).toContain('Retirement request cancelled');
    expect(html).toContain('VMMMS could not take it');
    expect(html).not.toContain('declined');
  });
});
