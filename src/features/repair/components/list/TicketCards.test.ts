import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ticket } from '../../../../test/ticketFixture';
import { TicketCards } from './TicketCards';

// covers: list board r2, phone B
const NOW = Date.parse('2026-12-04T01:00:00.000Z');
const rows = [
  ticket({ id: 'a', issueDescription: '[Clutch] Clutch disc worn: slips', dueAt: '2026-12-02T00:00:00.000Z', mechanics: [{ id: 'm1', name: 'Rommel Cruz' }] }),
  ticket({ id: 'b', status: 'IN_PROGRESS', dueAt: '2026-12-04T07:00:00.000Z', mechanics: [{ id: 'm1', name: 'Rommel Cruz' }] }),
];

function html(props: Partial<ComponentProps<typeof TicketCards>> = {}) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(TicketCards, {
        state: 'ready',
        rows,
        now: NOW,
        grouped: true,
        showMechanic: false,
        from: '/repairs?view=active',
        empty: { title: 'Nothing to do' },
        pagination: { page: 1, pageSize: 20, total: rows.length, onPageChange: () => {} },
        ...props,
      }),
    ),
  );
}

describe('phone ticket cards', () => {
  it('makes the whole card one link, with the issue, the truck, the due words and the status', () => {
    const out = html();
    expect(out.match(/<a /g)).toHaveLength(2);
    expect(out).toContain('href="/repairs/a"');
    for (const text of ['Clutch disc worn', 'ABC 123', '2 days late', 'Due today 3 PM', 'Assigned', 'In progress']) expect(out).toContain(text);
    expect(out).not.toContain('<button');
    expect(out).not.toContain('REP-');
  });

  it('heads the cards Late and Today, and not at all in another order', () => {
    expect(html()).toMatch(/<h2[^>]*>Late</);
    expect(html()).toMatch(/<h2[^>]*>Today</);
    expect(html()).not.toMatch(/<h2[^>]*>Later</);
    expect(html({ grouped: false })).not.toContain('<h2');
  });

  it('adds the mechanic for office roles only', () => {
    expect(html()).not.toContain('Rommel Cruz');
    expect(html({ showMechanic: true })).toContain('Rommel Cruz');
  });

  it('marks Critical for office roles, and no other priority', () => {
    const critical = [ticket({ id: 'c', priority: 'CRITICAL' }), ticket({ id: 'd', priority: 'HIGH' })];
    expect(html({ rows: critical, showMechanic: true }).match(/>Critical</g)).toHaveLength(1);
    expect(html({ rows: critical, showMechanic: true })).not.toContain('>High<');
    expect(html({ rows: critical })).not.toContain('>Critical<');
  });

  it('shows the empty text, and the pager only past one page', () => {
    expect(html({ rows: [] })).toContain('Nothing to do');
    expect(html()).not.toContain('Next');
    expect(html({ pagination: { page: 1, pageSize: 20, total: 30, onPageChange: () => {} } })).toContain('Next');
  });
});
