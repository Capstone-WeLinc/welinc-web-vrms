import { describe, expect, it } from 'vitest';
import { formatDue, formatStatusDate, formatWhen, statusText } from './relativeTime';

// Spec 0050, AC-13: Manila calendar days decide Today and Yesterday, whatever the device's zone.

// Thu Dec 10, 2026 09:00 in Manila (UTC+8)
const NOW = new Date('2026-12-10T01:00:00Z');

describe('formatWhen (AC-13)', () => {
  it('says Today and Yesterday by the Manila calendar day', () => {
    expect(formatWhen('2026-12-10T00:10:00Z', NOW)).toBe('Today 08:10');
    expect(formatWhen('2026-12-09T08:40:00Z', NOW)).toBe('Yesterday 16:40');
  });

  it('puts Manila midnight on the boundary, not UTC midnight', () => {
    // 23:59 Dec 9 in Manila is yesterday, 00:01 Dec 10 is today
    expect(formatWhen('2026-12-09T15:59:00Z', NOW)).toBe('Yesterday 23:59');
    expect(formatWhen('2026-12-09T16:01:00Z', NOW)).toBe('Today 00:01');
  });

  it('uses a weekday within the last 6 days, then a date', () => {
    expect(formatWhen('2026-12-08T07:30:00Z', NOW)).toBe('Tue 15:30');
    // 6 days back: Fri Dec 4
    expect(formatWhen('2026-12-04T02:00:00Z', NOW)).toBe('Fri 10:00');
    // 7 days back: Thu Dec 3
    expect(formatWhen('2026-12-03T02:00:00Z', NOW)).toBe('Dec 3');
  });

  it('adds the year in another year', () => {
    expect(formatWhen('2025-11-30T02:00:00Z', NOW)).toBe('Nov 30, 2025');
  });

  it('gives nothing for a bad value', () => {
    expect(formatWhen('nope', NOW)).toBe('');
  });
});

describe('status dates', () => {
  it('always carry the year', () => {
    expect(formatStatusDate('2026-11-12T02:00:00Z')).toBe('Nov 12, 2026');
  });

  it('leave the date out when unknown', () => {
    expect(statusText('INACTIVE', '2026-11-12T02:00:00Z')).toBe('Deactivated Nov 12, 2026');
    expect(statusText('DELETED', null)).toBe('Deleted');
    expect(statusText('DELETED', undefined)).toBe('Deleted');
  });

  it('show a due date without the time, with the year only outside this year', () => {
    expect(formatDue('2026-12-12T08:00:00Z', NOW)).toBe('Dec 12');
    expect(formatDue('2027-01-04T08:00:00Z', NOW)).toBe('Jan 4, 2027');
  });
});
