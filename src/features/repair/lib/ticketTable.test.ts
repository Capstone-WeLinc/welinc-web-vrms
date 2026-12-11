import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import { capList, inForLabel, ticketFlags, viewColumns } from './ticketTable';

const OPENED = Date.parse('2026-12-01T00:00:00.000Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('In for', () => {
  const open = ticket({ createdAt: '2026-12-01T00:00:00.000Z' });

  it('reads minutes, hours, then whole days', () => {
    expect(inForLabel(open, OPENED + 45 * MIN)).toBe('45 min');
    expect(inForLabel(open, OPENED + 5 * HOUR + 59 * MIN)).toBe('5 h');
    expect(inForLabel(open, OPENED + 3 * DAY + 23 * HOUR)).toBe('3 d');
  });

  it('never goes below 0 and is empty without an open time', () => {
    expect(inForLabel(open, OPENED - HOUR)).toBe('0 min');
    expect(inForLabel(ticket({ createdAt: '' }), OPENED)).toBeNull();
  });

  it('stops at the close for a finished ticket', () => {
    const closed = ticket({ createdAt: '2026-12-01T00:00:00.000Z', status: 'CLOSED', closedAt: '2026-12-03T00:00:00.000Z' });
    expect(inForLabel(closed, OPENED + 10 * DAY)).toBe('2 d');
  });
});

describe('flag pills', () => {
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
    expect(viewColumns('onhold')).toEqual({ extra: ['holdReason', 'backBy'], due: false });
    expect(viewColumns('signoff')).toEqual({ extra: ['sentBy', 'waitingSince'], due: true });
    expect(viewColumns('atShop')).toEqual({ extra: ['shop', 'quote'], due: true });
    expect(viewColumns('open')).toEqual({ extra: [], due: true });
    expect(viewColumns(null)).toEqual({ extra: [], due: true });
  });
});
