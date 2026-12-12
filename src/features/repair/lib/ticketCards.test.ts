import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { dueGroups, duePhrase } from './ticketCards';

// covers: list board r2, phone B. Friday Dec 4 2026, 9 AM in Manila
const NOW = Date.parse('2026-12-04T01:00:00.000Z');
const words = (dueAt: string | null, more = {}) => duePhrase(ticket({ dueAt, ...more }), NOW);

describe('due times in words', () => {
  it('says how late a ticket is', () => {
    expect(words('2026-12-02T00:00:00.000Z')).toEqual({ text: '2 days late', tone: 'late' });
    expect(words('2026-12-03T20:00:00.000Z')).toEqual({ text: '5 h late', tone: 'late' });
  });

  it('gives today and tomorrow a 12 hour time, by the Manila day', () => {
    expect(words('2026-12-04T07:00:00.000Z')).toEqual({ text: 'Due today 3 PM', tone: 'today' });
    expect(words('2026-12-04T07:30:00.000Z').text).toBe('Due today 3:30 PM');
    expect(words('2026-12-04T17:00:00.000Z')).toEqual({ text: 'Due tomorrow 1 AM', tone: 'plain' });
  });

  it('names the day this week, then the date', () => {
    expect(words('2026-12-07T02:00:00.000Z').text).toBe('Due Monday');
    expect(words('2026-12-24T02:00:00.000Z').text).toBe('Due Dec 24');
    expect(words(null)).toEqual({ text: 'No due date', tone: 'plain' });
  });

  it('never calls a paused ticket late for its due date', () => {
    expect(words('2026-12-02T02:00:00.000Z', { status: 'PENDING_APPROVAL' })).toEqual({ text: 'Was due Dec 2', tone: 'plain' });
  });
});

describe('Late, Today and Later', () => {
  it('groups in that order, keeps the list order inside, and leaves out empty groups', () => {
    const rows = [
      ticket({ id: 'mon', dueAt: '2026-12-07T02:00:00.000Z' }),
      ticket({ id: 'late', dueAt: '2026-12-02T00:00:00.000Z' }),
      ticket({ id: 'none', dueAt: null }),
      ticket({ id: 'today', dueAt: '2026-12-04T07:00:00.000Z' }),
    ];
    expect(dueGroups(rows, NOW).map((group) => [group.label, group.rows.map((row) => row.id)])).toEqual([
      ['Late', ['late']],
      ['Today', ['today']],
      ['Later', ['mon', 'none']],
    ]);
    expect(dueGroups([rows[0]], NOW).map((group) => group.key)).toEqual(['later']);
  });
});
