import { describe, expect, it } from 'vitest';
import { formatReadableDate } from '../../../lib/utils/format';
import { formatHoursMinutes } from './entryFormat';

describe('formatHoursMinutes', () => {
  it('shows hours and minutes, dropping a zero part', () => {
    expect(formatHoursMinutes(2.25)).toBe('2 h 15 min');
    expect(formatHoursMinutes(3)).toBe('3 h');
    expect(formatHoursMinutes(0.75)).toBe('45 min');
  });
});

describe('formatReadableDate', () => {
  it('reads as Nov 30, 2026 on the Manila calendar day', () => {
    expect(formatReadableDate('2026-11-30T02:00:00.000Z')).toBe('Nov 30, 2026');
    expect(formatReadableDate('2026-11-30T17:00:00.000Z')).toBe('Dec 1, 2026');
  });
  it('shows a dash for an invalid date', () => {
    expect(formatReadableDate('nope')).toBe('—');
  });
});
