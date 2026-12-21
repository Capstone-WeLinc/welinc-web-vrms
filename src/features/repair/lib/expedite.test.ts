import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  acceptBody,
  acceptExpediteSchema,
  neededByDay,
  stepUpPriority,
  tripStatusLabel,
  tripWhen,
} from './expedite';
import { toManilaInput } from './timeCorrections';

// covers: spec 0029 AC-16 and AC-19 (the trips card and the Accept dialog's rules)

describe('stepUpPriority (AC-19)', () => {
  it('goes one step up and stays at Critical', () => {
    expect(stepUpPriority('LOW')).toBe('MEDIUM');
    expect(stepUpPriority('MEDIUM')).toBe('HIGH');
    expect(stepUpPriority('HIGH')).toBe('CRITICAL');
    expect(stepUpPriority('CRITICAL')).toBe('CRITICAL');
  });
});

describe('trip wording (AC-16)', () => {
  it('shows the calendar day BMS sent, with the dispatch time when there is one', () => {
    expect(tripWhen({ serviceDate: '2026-11-29', dispatchTime: '06:30' })).toBe('Nov 29 06:30');
    expect(tripWhen({ serviceDate: '2026-12-01', dispatchTime: null })).toBe('Dec 1');
  });

  it('names the statuses and passes a new one through readably', () => {
    expect(tripStatusLabel('CONFIRMED')).toBe('Confirmed');
    expect(tripStatusLabel('PENDING')).toBe('Pending');
    expect(tripStatusLabel('ON_STANDBY')).toBe('On standby');
  });

  it('says when BMS needs the truck, or nothing', () => {
    expect(neededByDay('2026-12-01')).toBe('Dec 1');
    expect(neededByDay(null)).toBeNull();
  });
});

describe('acceptBody (AC-19)', () => {
  const ticket = { dueAt: '2026-12-01T01:00:00.000Z', updatedAt: '2026-11-28T01:00:00.000Z' };

  it('leaves the date out when the field still shows the ticket’s date, or is empty', () => {
    expect(acceptBody({ priority: 'HIGH', dueAt: toManilaInput(ticket.dueAt) }, ticket)).toEqual({
      priority: 'HIGH',
      updatedAt: ticket.updatedAt,
    });
    expect(acceptBody({ priority: 'HIGH', dueAt: '' }, ticket)).not.toHaveProperty('dueAt');
  });

  it('sends a changed date as ISO', () => {
    const body = acceptBody({ priority: 'CRITICAL', dueAt: '2026-11-30T17:00' }, ticket);
    // The field is Manila time whatever this computer's zone
    expect(body.dueAt).toBe('2026-11-30T09:00:00.000Z');
  });

  it('refuses a date that isn’t one', () => {
    expect(acceptExpediteSchema.safeParse({ priority: 'HIGH', dueAt: 'soon' }).success).toBe(false);
    expect(acceptExpediteSchema.safeParse({ priority: 'HIGH', dueAt: '' }).success).toBe(true);
  });
});

// Dates drop the year in the current Manila year (suite spec 0023), so the clock is pinned to Dec 2026.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T04:00:00Z'));
});
afterAll(() => {
  vi.useRealTimers();
});
