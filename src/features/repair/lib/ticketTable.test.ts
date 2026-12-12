import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { capList, issueHeadline, rowDue, ticketFlags, viewColumns } from './ticketTable';

const NOW = Date.parse('2026-12-04T00:00:00.000Z');

describe('the issue headline', () => {
  it('takes the first root cause, counts the other issues and keeps the whole text', () => {
    expect(issueHeadline('[Clutch] Clutch disc worn: slips, [Brakes] Pads worn: 2 mm')).toEqual({
      text: 'Clutch disc worn',
      more: 1,
      full: 'Clutch disc worn: slips, Pads worn: 2 mm',
    });
  });

  it('shows free text whole, and nothing for no text', () => {
    expect(issueHeadline('Noise when turning, left side')).toEqual({ text: 'Noise when turning, left side', more: 0, full: 'Noise when turning, left side' });
    expect(issueHeadline('  ')).toBeNull();
    expect(issueHeadline(undefined)).toBeNull();
  });
});

describe('the due words on a row', () => {
  it('reads late, soon and plain', () => {
    expect(rowDue(ticket({ dueAt: '2026-12-02T00:00:00.000Z' }), NOW)).toEqual({ text: '2 days overdue', tone: 'late' });
    expect(rowDue(ticket({ dueAt: '2026-12-04T09:00:00.000Z', dueSoonAt: '2026-12-03T09:00:00.000Z' }), NOW)).toEqual({ text: 'Due in 9 h', tone: 'soon' });
    expect(rowDue(ticket({ dueAt: '2026-12-07T00:00:00.000Z' }), NOW)).toEqual({ text: 'Due in 3 days', tone: 'plain' });
    expect(rowDue(ticket({ dueAt: null }), NOW)).toBeNull();
  });

  it('never counts down a paused ticket past its due date', () => {
    expect(rowDue(ticket({ status: 'PENDING_APPROVAL', dueAt: '2026-12-02T00:00:00.000Z' }), NOW)).toEqual({ text: 'Was due Dec 2', tone: 'plain' });
  });
});

describe('row flags', () => {
  it('lists every flag, most urgent first', () => {
    const all = ticket({ changedSinceSeen: true, fromVmmsWorkOrder: 'WO-1', transferPending: true, truckRemoved: true, isRepeatRepair: true });
    expect(ticketFlags(all)).toEqual(['truckRemoved', 'transfer', 'cameBack', 'changed', 'fromVmms']);
    expect(ticketFlags(ticket({ fromVmmsSource: 'FUEL_ANOMALY' }))).toEqual(['fromVmms']);
    expect(ticketFlags(ticket())).toEqual([]);
  });

  it('caps at 2 with a "+N" count', () => {
    expect(capList(['a', 'b', 'c', 'd', 'e'])).toEqual({ shown: ['a', 'b'], more: 3 });
    expect(capList(['a', 'b'])).toEqual({ shown: ['a', 'b'], more: 0 });
    expect(capList([])).toEqual({ shown: [], more: 0 });
  });
});

describe('columns per view', () => {
  it('gives each view its own columns, whatever the rows hold', () => {
    expect(viewColumns('onhold')).toEqual({ extra: ['holdReason', 'backBy'], due: false, status: false });
    expect(viewColumns('signoff')).toEqual({ extra: ['sentBy', 'waitingSince'], due: true, status: false });
    expect(viewColumns('atShop')).toEqual({ extra: ['shop', 'quote'], due: true, status: true });
    expect(viewColumns('open')).toEqual({ extra: [], due: true, status: true });
    expect(viewColumns(null)).toEqual({ extra: [], due: true, status: true });
  });
});
