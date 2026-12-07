import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { dayKey, formatCalendarDay, formatDateTime, formatIsoDate, formatReadableDate, formatShortDate, monthKey } from './format';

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

// Dates drop the year in the current Manila year (suite spec 0023), so the clock is pinned to Dec 2026.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-07T04:00:00Z'));
});
afterAll(() => {
  vi.useRealTimers();
});
