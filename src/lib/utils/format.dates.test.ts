import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  dayKey,
  formatCalendarDay,
  formatDateTime,
  formatIsoDate,
  formatNearDateTime,
  formatNearDay,
  formatReadableDate,
  formatShortDate,
  monthKey,
} from './format';

// Suite spec 0023: dates on screen read as words; ISO stays for exports and keys.
const NOW = new Date('2026-12-07T04:00:00Z');

describe('readable dates (suite spec 0023)', () => {
  it('drops the year in the current Manila year, keeps it otherwise', () => {
    expect(formatShortDate('2026-11-30T02:00:00Z', NOW)).toBe('Nov 30');
    expect(formatShortDate('2025-11-30T02:00:00Z', NOW)).toBe('Nov 30, 2025');
  });

  it('reads the Manila day, not the UTC one', () => {
    expect(formatShortDate('2026-11-30T18:00:00Z', NOW)).toBe('Dec 1');
  });

  it('decides the year in Manila at New Year', () => {
    const newYear = new Date('2026-12-31T17:00:00Z'); // 2027-01-01 01:00 in Manila
    expect(formatShortDate('2026-12-30T04:00:00Z', newYear)).toBe('Dec 30, 2026');
  });

  it('always shows the year in the readable form', () => {
    expect(formatReadableDate('2026-11-30T02:00:00Z')).toBe('Nov 30, 2026');
  });

  it('adds a 24 hour time', () => {
    expect(formatDateTime('2026-11-30T02:25:00Z')).toMatch(/^Nov 30(, 2026)? 10:25$/);
  });

  it('shows a dash for a bad date', () => {
    expect(formatShortDate('nope')).toBe('—');
  });

  it('keeps ISO for exports and grouping keys', () => {
    expect(formatIsoDate('2026-11-30T18:00:00Z')).toBe('2026-12-01');
    expect(dayKey('2026-11-30T02:00:00Z')).toBe('2026-11-30');
    expect(monthKey('2026-11-30T02:00:00Z')).toBe('2026-11');
  });

  it('words a zoneless calendar day without shifting it', () => {
    expect(formatCalendarDay('2026-11-29', NOW)).toBe('Nov 29');
    expect(formatCalendarDay('2025-11-29T00:00:00Z', NOW)).toBe('Nov 29, 2025');
  });
});

describe('formatNearDateTime (suite spec 0023 rule 5)', () => {
  // 2026-12-10 09:40 Asia/Manila
  const ANCHOR = new Date('2026-12-10T01:40:00Z');

  it('uses Today, Tomorrow and Yesterday in Asia/Manila', () => {
    expect(formatNearDateTime('2026-12-10T09:40:00Z', ANCHOR)).toBe('Today 17:40');
    expect(formatNearDateTime('2026-12-11T01:40:00Z', ANCHOR)).toBe('Tomorrow 09:40');
    expect(formatNearDateTime('2026-12-09T08:10:00Z', ANCHOR)).toBe('Yesterday 16:10');
  });

  it('uses weekday + month + day within six calendar days both ways', () => {
    // +3 days: Sun Dec 13 09:40 Manila
    expect(formatNearDateTime('2026-12-13T01:40:00Z', ANCHOR)).toBe('Sun, Dec 13 09:40');
    // +6 days: Wed Dec 16 09:40 Manila (still within six days)
    expect(formatNearDateTime('2026-12-16T01:40:00Z', ANCHOR)).toBe('Wed, Dec 16 09:40');
    // -6 days: Fri Dec 4 09:40 Manila
    expect(formatNearDateTime('2026-12-04T01:40:00Z', ANCHOR)).toBe('Fri, Dec 4 09:40');
  });

  it('drops weekday beyond six calendar days and keeps year outside the current Manila year', () => {
    // +7 days: Thu Dec 17 09:40 Manila (beyond 6 days)
    expect(formatNearDateTime('2026-12-17T01:40:00Z', ANCHOR)).toBe('Dec 17 09:40');
    // +14 days: Dec 24 09:40 Manila
    expect(formatNearDateTime('2026-12-24T01:40:00Z', ANCHOR)).toBe('Dec 24 09:40');
    // -7 days: Dec 3 09:40 Manila
    expect(formatNearDateTime('2026-12-03T01:40:00Z', ANCHOR)).toBe('Dec 3 09:40');
    // Next year
    expect(formatNearDateTime('2027-01-15T01:40:00Z', ANCHOR)).toBe('Jan 15, 2027 09:40');
    // Previous year
    expect(formatNearDateTime('2025-11-24T01:40:00Z', ANCHOR)).toBe('Nov 24, 2025 09:40');
  });

  it('handles Manila midnight boundaries (UTC+8)', () => {
    // 2026-12-10T16:30:00Z is 2026-12-11 00:30 Manila (Tomorrow)
    expect(formatNearDateTime('2026-12-10T16:30:00Z', ANCHOR)).toBe('Tomorrow 00:30');
    // 2026-12-09T15:59:00Z is 2026-12-09 23:59 Manila (Yesterday)
    expect(formatNearDateTime('2026-12-09T15:59:00Z', ANCHOR)).toBe('Yesterday 23:59');
  });

  it('returns a dash for an invalid date and exposes day-only helper', () => {
    expect(formatNearDateTime('invalid', ANCHOR)).toBe('—');
    expect(formatNearDay('invalid', ANCHOR)).toBe('—');
    expect(formatNearDay('2026-12-13T01:40:00Z', ANCHOR)).toBe('Sun, Dec 13');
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
