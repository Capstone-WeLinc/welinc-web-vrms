import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ALL_TIME, RANGE_ORDER_ERROR, resolveRange, type DateRangeValue } from './dateRange';

// Spec 0003, AC-3: day boundaries are midnight in Manila (UTC+8), whatever the device's zone.
// The device is set to Los Angeles here (UTC-8 in winter), a day behind Manila, to prove it.
const range = (preset: DateRangeValue['preset'], from = '', to = ''): DateRangeValue => ({ preset, from, to });

let zone: string | undefined;
beforeAll(() => {
  zone = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
});
afterAll(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

// 2026-12-22 03:00 in Manila, still 2026-12-21 11:00 in Los Angeles.
const NOW = new Date('2026-12-21T19:00:00Z');

describe('resolveRange in Manila time', () => {
  it('runs on a device that is not in Manila', () => {
    expect(new Date(NOW).getDate()).toBe(21);
  });

  it('sends nothing for All time', () => {
    expect(resolveRange(ALL_TIME, NOW)).toEqual({ status: 'ready' });
  });

  it('This month is Manila midnight on the 1st to the 1st of next month', () => {
    expect(resolveRange(range('month'), NOW)).toEqual({
      status: 'ready',
      from: '2026-11-30T16:00:00.000Z', // 2026-12-01 00:00 Manila
      to: '2026-12-31T16:00:00.000Z', // 2027-01-01 00:00 Manila
    });
  });

  it('Last 90 days is today in Manila minus 89 days to tomorrow', () => {
    expect(resolveRange(range('90d'), NOW)).toEqual({
      status: 'ready',
      from: '2026-09-23T16:00:00.000Z', // 2026-09-24 00:00 Manila
      to: '2026-12-22T16:00:00.000Z', // 2026-12-23 00:00 Manila
    });
  });

  it('This year is Jan 1 to next Jan 1 in Manila, and decides the year in Manila', () => {
    expect(resolveRange(range('year'), NOW)).toEqual({
      status: 'ready',
      from: '2025-12-31T16:00:00.000Z',
      to: '2026-12-31T16:00:00.000Z',
    });
    // 2026-12-31 17:00 UTC is already 2027-01-01 in Manila.
    const newYear = new Date('2026-12-31T17:00:00Z');
    expect(resolveRange(range('year'), newYear)).toMatchObject({ from: '2026-12-31T16:00:00.000Z', to: '2027-12-31T16:00:00.000Z' });
    expect(resolveRange(range('month'), newYear)).toMatchObject({ from: '2026-12-31T16:00:00.000Z', to: '2027-01-31T16:00:00.000Z' });
  });

  it('Custom is Manila midnight on the from day to the day after the to day', () => {
    expect(resolveRange(range('custom', '2026-12-01', '2026-12-31'), NOW)).toEqual({
      status: 'ready',
      from: '2026-11-30T16:00:00.000Z',
      to: '2026-12-31T16:00:00.000Z',
    });
  });

  it('Custom waits for both days and rejects a start after the end', () => {
    expect(resolveRange(range('custom', '2026-12-01', ''), NOW)).toEqual({ status: 'incomplete' });
    expect(resolveRange(range('custom', '2026-12-05', '2026-12-01'), NOW)).toEqual({ status: 'invalid', error: RANGE_ORDER_ERROR });
  });
});
