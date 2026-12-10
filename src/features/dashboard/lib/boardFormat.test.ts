import { describe, expect, it } from 'vitest';
import { ageLabel, clockText, dueDay, flowLine, hoursMinutes } from './boardFormat';

const NOW = Date.parse('2026-12-08T02:00:00Z'); // 10:00 in Manila
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

describe('ageLabel (spec 0047, AC-9)', () => {
  it('counts minutes, then hours up to 48, then days', () => {
    expect(ageLabel(ago(4), NOW).text).toBe('Just now');
    expect(ageLabel(ago(35), NOW).text).toBe('35 min');
    expect(ageLabel(ago(45 * 60 + 30), NOW)).toEqual({ text: '45 h', old: false });
    expect(ageLabel(ago(48 * 60), NOW)).toEqual({ text: '2 days', old: true });
  });
});

describe('dueDay', () => {
  it('reads the Manila day and marks a past due date', () => {
    expect(dueDay('2026-12-08T09:00:00Z', NOW)).toEqual({ text: 'Today', late: false });
    expect(dueDay('2026-12-08T17:00:00Z', NOW)).toEqual({ text: 'Tomorrow', late: false });
    expect(dueDay('2026-12-01T02:00:00Z', NOW)).toEqual({ text: 'Dec 1', late: true });
    expect(dueDay(null, NOW)).toBeNull();
  });
});

describe('clock, hours and the chart line', () => {
  it('formats them', () => {
    expect(clockText(6_120_000)).toBe('1:42:00');
    expect(hoursMinutes(564)).toBe('9 h 24 m');
    expect(flowLine([{ cameIn: 8, finished: 2 }])).toBe('Last 1 days: 6 more came in than finished');
    expect(flowLine([{ cameIn: 1, finished: 3 }])).toBe('Last 1 days: 2 more finished than came in');
    expect(flowLine([{ cameIn: 2, finished: 2 }])).toBe('Last 1 days: as many finished as came in');
  });
});
