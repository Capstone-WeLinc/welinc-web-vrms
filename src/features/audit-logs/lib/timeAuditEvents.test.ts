import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import type { AuditChange, AuditEvent } from '../../../types';
import { AuditEventItem } from '../components/AuditEventItem';
import { eventStyle, eventText, TIME_AUDIT_EVENTS, timeEventLine } from './auditEvents';

const c = (field: string, before: string | null, after: string | null): AuditChange => ({ field, before, after });
const chief = { id: 'u-1', name: 'Chief Mechanic', email: 'chief@welinc.com', role: 'CHIEF_MECHANIC' };

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-08T04:00:00.000Z'));
});
afterAll(() => {
  vi.useRealTimers();
});

describe('time audit event styles and sentences (spec 0039)', () => {
  it('gives every time audit event type its own icon rather than the fallback', () => {
    const fallback = eventStyle('NOT_A_TYPE').icon;
    for (const type of TIME_AUDIT_EVENTS) {
      expect(eventStyle(type).icon).not.toBe(fallback);
    }
  });

  it('writes plain English sentences with the mechanic’s name and no raw field names', () => {
    expect(
      eventText({
        type: 'TIME_CORRECTED',
        actor: chief,
        changes: [c('mechanic', null, 'Mechanic A')],
      }),
    ).toBe('Chief Mechanic changed Mechanic A’s time on this ticket');

    expect(
      eventText({
        type: 'TIME_ADDED',
        actor: chief,
        changes: [c('mechanic', null, 'Mechanic A')],
      }),
    ).toBe('Chief Mechanic added Mechanic A’s time on this ticket');

    expect(
      eventText({
        type: 'TIME_STOPPED',
        actor: chief,
        changes: [c('mechanic', null, 'Mechanic A')],
      }),
    ).toBe('Chief Mechanic stopped Mechanic A’s clock on this ticket');

    expect(
      eventText({
        type: 'TIME_REMOVED',
        actor: chief,
        changes: [c('mechanic', null, 'Mechanic A')],
      }),
    ).toBe('Chief Mechanic removed Mechanic A’s time on this ticket');

    // 09:00 UTC = 17:00 Manila
    expect(
      eventText({
        type: 'TIME_AUTO_STOPPED',
        actor: null,
        changes: [c('mechanic', null, 'Mechanic A'), c('endedAt', null, '2026-12-08T09:00:00.000Z')],
      }),
    ).toBe('Mechanic A’s clock stopped by itself at 17:00 on this ticket');
  });
});

describe('timeEventLine (spec 0039)', () => {
  it('formats before and after spans for TIME_CORRECTED in Manila time', () => {
    // 00:00 UTC = 08:00, 02:00 UTC = 10:00, 01:30 UTC = 09:30 Manila
    expect(
      timeEventLine({
        type: 'TIME_CORRECTED',
        changes: [
          c('mechanic', null, 'Mechanic A'),
          c('startedAt', '2026-12-08T00:00:00.000Z', '2026-12-08T00:00:00.000Z'),
          c('endedAt', '2026-12-08T02:00:00.000Z', '2026-12-08T01:30:00.000Z'),
        ],
      }),
    ).toBe('08:00 to 10:00, now 08:00 to 09:30');
  });

  it('includes dates when TIME_CORRECTED moves across Manila calendar days', () => {
    expect(
      timeEventLine({
        type: 'TIME_CORRECTED',
        changes: [
          c('startedAt', '2026-12-07T00:00:00.000Z', '2026-12-08T00:00:00.000Z'),
          c('endedAt', '2026-12-07T02:00:00.000Z', '2026-12-08T02:00:00.000Z'),
        ],
      }),
    ).toBe('Dec 7 08:00 to 10:00, now Dec 8 08:00 to 10:00');
  });

  it('handles start-only (running) and end-only corrections', () => {
    expect(
      timeEventLine({
        type: 'TIME_CORRECTED',
        changes: [
          c('startedAt', '2026-12-08T00:00:00.000Z', '2026-12-08T00:30:00.000Z'),
          c('endedAt', null, null),
        ],
      }),
    ).toBe('Start 08:00, now 08:30');

    expect(
      timeEventLine({
        type: 'TIME_CORRECTED',
        changes: [c('endedAt', '2026-12-08T02:00:00.000Z', '2026-12-08T01:30:00.000Z')],
      }),
    ).toBe('End 10:00, now 09:30');
  });

  it('names the day when the work was on another day than the row', () => {
    const at = '2026-12-09T01:00:00.000Z';
    const start = '2026-12-08T00:00:00.000Z';
    const end = '2026-12-08T02:00:00.000Z';
    expect(timeEventLine({ type: 'TIME_ADDED', at, changes: [c('startedAt', null, start), c('endedAt', null, end)] })).toBe(
      'Dec 8 08:00 to 10:00',
    );
    expect(
      timeEventLine({ type: 'TIME_ADDED', at: end, changes: [c('startedAt', null, start), c('endedAt', null, end)] }),
    ).toBe('08:00 to 10:00');
    expect(
      timeEventLine({
        type: 'TIME_CORRECTED',
        at,
        changes: [c('startedAt', start, start), c('endedAt', end, '2026-12-08T01:30:00.000Z')],
      }),
    ).toBe('Dec 8 08:00 to 10:00, now Dec 8 08:00 to 09:30');
  });

  it('formats TIME_ADDED, TIME_STOPPED, TIME_REMOVED and TIME_AUTO_STOPPED without raw ISO strings', () => {
    expect(
      timeEventLine({
        type: 'TIME_ADDED',
        changes: [
          c('startedAt', null, '2026-12-08T00:00:00.000Z'),
          c('endedAt', null, '2026-12-08T02:00:00.000Z'),
        ],
      }),
    ).toBe('08:00 to 10:00');

    expect(
      timeEventLine({
        type: 'TIME_STOPPED',
        changes: [
          c('startedAt', '2026-12-08T00:00:00.000Z', '2026-12-08T00:00:00.000Z'),
          c('endedAt', null, '2026-12-08T09:00:00.000Z'),
        ],
      }),
    ).toBe('08:00 to 17:00');

    expect(
      timeEventLine({
        type: 'TIME_STOPPED',
        changes: [c('endedAt', null, '2026-12-08T09:00:00.000Z')],
      }),
    ).toBe('Stopped at 17:00');

    expect(
      timeEventLine({
        type: 'TIME_REMOVED',
        changes: [
          c('startedAt', '2026-12-08T00:00:00.000Z', null),
          c('endedAt', '2026-12-08T02:00:00.000Z', null),
        ],
      }),
    ).toBe('08:00 to 10:00');

    expect(
      timeEventLine({
        type: 'TIME_REMOVED',
        changes: [c('startedAt', '2026-12-08T00:00:00.000Z', null), c('endedAt', null, null)],
      }),
    ).toBe('Started at 08:00');

    expect(
      timeEventLine({
        type: 'TIME_AUTO_STOPPED',
        changes: [c('endedAt', null, '2026-12-08T09:00:00.000Z')],
      }),
    ).toBeNull();

    expect(
      timeEventLine({
        type: 'TIME_ADDED',
        changes: [c('startedAt', null, 'invalid'), c('endedAt', null, 'invalid')],
      }),
    ).toBeNull();
  });
});

describe('AuditEventItem rendering for time events', () => {
  function renderItem(event: AuditEvent) {
    return renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(TooltipProvider, null, createElement('ul', null, createElement(AuditEventItem, { event }))),
      ),
    );
  }

  it('renders TIME_CORRECTED with sentence, formatted span and reason, and no raw ISO or field names', () => {
    const html = renderItem({
      id: 'ev-1',
      type: 'TIME_CORRECTED',
      category: 'CHECKLIST',
      at: '2026-12-08T03:00:00.000Z',
      actor: chief,
      ticket: { id: 't-1', repairNumber: 'REP-20261208-0001' },
      changes: [
        c('mechanic', null, 'Mechanic A'),
        c('startedAt', '2026-12-08T00:00:00.000Z', '2026-12-08T00:00:00.000Z'),
        c('endedAt', '2026-12-08T02:00:00.000Z', '2026-12-08T01:30:00.000Z'),
      ],
      note: 'Left bay early for lunch',
    });
    expect(html).toContain('changed Mechanic A’s time on');
    expect(html).toContain('08:00 to 10:00, now 08:00 to 09:30');
    expect(html).toContain('Left bay early for lunch');
    expect(html).not.toContain('startedAt');
    expect(html).not.toContain('endedAt');
    expect(html).not.toContain('2026-12-08T00:00:00.000Z');
  });

  it('renders TIME_AUTO_STOPPED with no actor', () => {
    const html = renderItem({
      id: 'ev-2',
      type: 'TIME_AUTO_STOPPED',
      category: 'CHECKLIST',
      at: '2026-12-08T09:00:00.000Z',
      actor: null,
      ticket: { id: 't-1', repairNumber: 'REP-20261208-0001' },
      changes: [
        c('mechanic', null, 'Mechanic A'),
        c('startedAt', '2026-12-08T00:00:00.000Z', '2026-12-08T00:00:00.000Z'),
        c('endedAt', null, '2026-12-08T09:00:00.000Z'),
      ],
      note: null,
    });
    expect(html).toContain('Mechanic A’s clock stopped by itself at 17:00 on');
    expect(html).toContain('08:00 to 17:00');
    expect(html).not.toContain('2026-12-08T00:00:00.000Z');
  });
});
