import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MechanicOpenTicket } from '../../../../lib/api/vrmsConfigApi';
import { OpenTicketsSection } from './OpenTicketsSection';

const ticket: MechanicOpenTicket = {
  id: 't1',
  repairNumber: 'R-0001',
  repairStatus: 'IN_PROGRESS',
  updatedAt: '2026-12-01T00:00:00.000Z',
  plateNumber: 'ABC 123',
  mechanics: [{ id: 'm1', name: 'Ana' }],
};

const render = (canAssign: boolean) =>
  renderToStaticMarkup(
    createElement(OpenTicketsSection, {
      state: { status: 'ready', data: { mechanicId: 'm1', tickets: [ticket] } },
      onRetry: () => {},
      canAssign,
      empty: { kind: 'other' },
      busyId: null,
      onReassign: () => {},
      onUnassign: () => {},
    }),
  );

// covers: QA Dec 2026 (Samuel): no ⋮ that would only repeat the row's own Open ticket link
describe('OpenTicketsSection row menu', () => {
  it('shows the ⋮ to someone who may reassign', () => {
    expect(render(true)).toContain('aria-label="Actions for R-0001"');
  });

  it('shows no ⋮ without ticket.assign: the row itself opens the ticket', () => {
    const html = render(false);
    expect(html).not.toContain('aria-label="Actions for R-0001"');
    expect(html).toContain('href="/repairs/t1"');
  });
});
