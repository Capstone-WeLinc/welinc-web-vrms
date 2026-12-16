import { describe, expect, it } from 'vitest';
import type { HoldDetail, TicketCan } from '../../../types';
import { formatMinutesSpan } from '../../../lib/utils/format';
import {
  canPutOnHold,
  detailHold,
  expectedAtError,
  heldFor,
  holdBannerText,
  holdIsLate,
  holdQuickPicks,
  lateLabel,
  needsNote,
  needsParts,
  partRowError,
  partsPayload,
} from './hold';

// Spec 0049: the web's hold rules. Every helper takes `now`.

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
// Thu Dec 10 2026, 22:30 Manila
const now = new Date('2026-12-10T14:30:00.000Z');

describe('formatMinutesSpan (AC-24)', () => {
  it('reads whole minutes as days and hours', () => {
    expect(formatMinutesSpan(2 * 1440 + 5 * 60 + 12)).toBe('2 d 5 h');
    expect(formatMinutesSpan(3 * 1440)).toBe('3 d');
    expect(formatMinutesSpan(5 * 60 + 20)).toBe('5 h 20 min');
    expect(formatMinutesSpan(120)).toBe('2 h');
    expect(formatMinutesSpan(45)).toBe('45 min');
  });

  it('reads nothing and negatives as 0 min', () => {
    expect(formatMinutesSpan(null)).toBe('0 min');
    expect(formatMinutesSpan(-30)).toBe('0 min');
    expect(formatMinutesSpan(Number.NaN)).toBe('0 min');
  });
});

describe('holdQuickPicks (AC-17)', () => {
  it('picks 08:00 Manila tomorrow and in 3 days, from the Manila day', () => {
    const [tomorrow, three] = holdQuickPicks(now);
    expect(tomorrow.label).toBe('Tomorrow 08:00');
    expect(tomorrow.at.toISOString()).toBe('2026-12-11T00:00:00.000Z');
    expect(three.at.toISOString()).toBe('2026-12-13T00:00:00.000Z');
  });

  it('uses the Manila day even when UTC is still the day before', () => {
    // Fri Dec 11 07:00 Manila is Thu Dec 10 23:00 UTC
    const [tomorrow] = holdQuickPicks(new Date('2026-12-10T23:00:00.000Z'));
    expect(tomorrow.at.toISOString()).toBe('2026-12-12T00:00:00.000Z');
  });
});

describe('expectedAtError (AC-5)', () => {
  it('needs a time after the start and within 60 days', () => {
    expect(expectedAtError(null, now)).toMatch(/Pick when/);
    expect(expectedAtError(new Date(now.getTime()), now)).toMatch(/after now/);
    expect(expectedAtError(new Date(now.getTime() + 61 * DAY), now)).toMatch(/60 days/);
    expect(expectedAtError(new Date(now.getTime() + 60 * DAY), now)).toBeNull();
    expect(expectedAtError(new Date(now.getTime() + HOUR), now)).toBeNull();
  });
});

describe('reason codes (AC-1, AC-5)', () => {
  it('reads the code, never the name', () => {
    expect(needsParts('parts')).toBe(true);
    expect(needsParts('tool')).toBe(false);
    expect(needsParts(null)).toBe(false);
    expect(needsNote('other')).toBe(true);
    expect(needsNote('parts')).toBe(false);
    expect(lateLabel('parts')).toBe('Parts late');
    expect(lateLabel('approval')).toBe('Hold past its date');
  });
});

describe('part rows (AC-5)', () => {
  const row = { key: 'a', name: 'Brake pads', quantity: '2', supplier: '' };

  it('checks name, quantity and supplier', () => {
    expect(partRowError(row)).toBeNull();
    expect(partRowError({ ...row, name: '  ' })).toMatch(/Name/);
    expect(partRowError({ ...row, name: 'x'.repeat(101) })).toMatch(/100/);
    expect(partRowError({ ...row, quantity: '0' })).toMatch(/1 to 999/);
    expect(partRowError({ ...row, quantity: '1000' })).toMatch(/1 to 999/);
    expect(partRowError({ ...row, quantity: '1.5' })).toMatch(/1 to 999/);
    expect(partRowError({ ...row, supplier: 'y'.repeat(101) })).toMatch(/Supplier/);
  });

  it('trims and leaves a blank supplier out', () => {
    expect(partsPayload([{ ...row, name: ' Brake pads ', supplier: ' ' }, { ...row, key: 'b', supplier: ' Auto Hub ' }])).toEqual([
      { name: 'Brake pads', quantity: 2 },
      { name: 'Brake pads', quantity: 2, supplier: 'Auto Hub' },
    ]);
    // Spec 0051, AC-13: the Parts list link goes along when there is one
    expect(partsPayload([{ ...row, supplier: '', partId: 'p1' }])[0]).toEqual({ name: 'Brake pads', quantity: 2, partId: 'p1' });
  });
});

const hold: HoldDetail = {
  id: 'h1',
  reasonCode: 'parts',
  reasonName: 'Waiting for parts',
  note: null,
  expectedAt: new Date(now.getTime() + DAY).toISOString(),
  decision: 'PENDING',
  requestedByName: 'Ana Cruz',
  startedAt: new Date(now.getTime() - 2 * DAY - 5 * HOUR).toISOString(),
  late: false,
  parts: [],
  canConfirm: false,
  canResume: true,
  canChangeDate: true,
};

describe('banner and lateness (AC-14, AC-17)', () => {
  it('builds the banner lines with no dot separator', () => {
    const text = holdBannerText(hold, now);
    expect(text.title).toBe('On hold, Waiting for parts');
    expect(text.since).toMatch(/^Since .+ \(2 d 5 h\)$/);
    expect(text.back).toBe('Back Tomorrow 22:30');
    expect(Object.values(text).join(' ')).not.toContain(String.fromCharCode(0xb7));
  });

  it('is late once the expected date passes', () => {
    expect(holdIsLate(hold, now.getTime())).toBe(false);
    expect(holdIsLate(hold, now.getTime() + DAY + 1)).toBe(true);
    expect(heldFor(hold.startedAt, now.getTime())).toBe('2 d 5 h');
  });
});

describe('canPutOnHold and detailHold (AC-5, AC-17)', () => {
  const can = { work: true } as TicketCan;
  const ticket = { status: 'IN_PROGRESS' as const, hold: null, can };

  it('needs In progress and no open hold', () => {
    expect(canPutOnHold(ticket, { approver: true, assignedToMe: false })).toBe(true);
    expect(canPutOnHold({ ...ticket, status: 'ASSIGNED' }, { approver: true, assignedToMe: false })).toBe(false);
    expect(canPutOnHold({ ...ticket, hold }, { approver: true, assignedToMe: true })).toBe(false);
  });

  it('lets a mechanic hold only a ticket they work on', () => {
    expect(canPutOnHold(ticket, { approver: false, assignedToMe: true })).toBe(true);
    expect(canPutOnHold(ticket, { approver: false, assignedToMe: false })).toBe(false);
    expect(canPutOnHold({ ...ticket, can: { work: false } as TicketCan }, { approver: false, assignedToMe: true })).toBe(false);
  });

  it('reads the full hold only from the single ticket answer', () => {
    expect(detailHold({ hold })).toBe(hold);
    expect(detailHold({ hold: { reasonName: 'x', startedAt: '', expectedAt: '', decision: 'PENDING', late: false } })).toBeNull();
    expect(detailHold({ hold: null })).toBeNull();
  });
});

describe('holdDateFrom', () => {
  it('reads a Manila day and time, null when either is off', async () => {
    const { holdDateFrom } = await import('./hold');
    expect(holdDateFrom({ day: '2026-12-11', time: '08:00' })?.toISOString()).toBe('2026-12-11T00:00:00.000Z');
    expect(holdDateFrom({ day: '', time: '08:00' })).toBeNull();
    expect(holdDateFrom({ day: '2026-12-11', time: '8' })).toBeNull();
    expect(holdDateFrom({ day: '2026-02-31', time: '08:00' })).toBeNull();
  });
});

describe('hold parts to add (AC-18)', async () => {
  const { holdPartChoices, holdPartErrors, holdPartsBody } = await import('./hold');
  const lines = [
    { id: 'p1', holdId: 'h1', name: 'Brake pads', quantity: 2, supplier: 'Auto Hub' },
    { id: 'p2', holdId: 'h1', name: 'Rotor', quantity: 1, supplier: null },
    { id: 'p3', holdId: 'h1', name: 'Clips', quantity: 4, supplier: null },
  ];

  it('ticks every line with its quantity and an empty cost', () => {
    const choices = holdPartChoices(lines);
    expect(choices.map((c) => [c.checked, c.quantity, c.unitCost])).toEqual([
      [true, '2', ''],
      [true, '1', ''],
      [true, '4', ''],
    ]);
    expect(holdPartErrors(choices[0]).unitCost).toBeDefined();
    expect(holdPartErrors({ ...choices[0], unitCost: '120.50' })).toEqual({ quantity: undefined, unitCost: undefined });
    expect(holdPartErrors({ ...choices[0], checked: false })).toEqual({});
  });

  it('adds ticked lines, dismisses only the ones marked, leaves the rest', () => {
    const [a, b, c] = holdPartChoices(lines);
    expect(
      holdPartsBody([
        { ...a, unitCost: ' 120.5 ' },
        { ...b, checked: false, dismissed: true },
        { ...c, checked: false },
      ]),
    ).toEqual({ lines: [{ holdPartId: 'p1', unitCost: 120.5, quantity: 2 }], dismiss: ['p2'] });
  });
});
