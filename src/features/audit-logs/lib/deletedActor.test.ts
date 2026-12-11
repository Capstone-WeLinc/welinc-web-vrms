import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { AuditEvent } from '../../../types';
import { AuditEventItem } from '../components/AuditEventItem';

// covers: the ticket timeline tags an actor who deleted their account (actorDeleted)

const event = (over: Partial<AuditEvent> = {}): AuditEvent => ({
  id: 'e1',
  type: 'STATUS_CHANGE',
  category: 'STATUS',
  at: '2026-12-08T04:00:00.000Z',
  actor: { id: 'u-1', name: 'Juan Dela Cruz', email: null, role: 'MECHANIC' },
  ticket: { id: 't1', repairNumber: 'REP-1' },
  changes: [{ field: 'repairStatus', before: 'ASSIGNED', after: 'IN_PROGRESS' }],
  note: null,
  ...over,
});

const render = (e: AuditEvent) =>
  renderToStaticMarkup(
    createElement(MemoryRouter, null, createElement(TooltipProvider, null, createElement('ul', null, createElement(AuditEventItem, { event: e })))),
  );

describe('Deleted account tag', () => {
  it('shows beside the name only when the actor deleted their account', () => {
    expect(render(event({ actorDeleted: true }))).toContain('Deleted account');
    expect(render(event())).not.toContain('Deleted account');
  });
});
