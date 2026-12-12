import { describe, expect, it } from 'vitest';
import {
  coversWords,
  defaultSendTime,
  isDefaultSchedule,
  LAST_DAY,
  normalDays,
  ordinal,
  scheduleBody,
  scheduleProblem,
  scheduleWords,
  startingChoice,
  subscriptionLine,
} from './reports';

// QA Dec 2026: a schedule's own days and send time, matching the backend's POST/PATCH contract.

const choice = (days: number[], monthDay: number | null = null, sendTime = '07:00') => ({ days, monthDay, sendTime });

describe('schedule days and send time', () => {
  it('stores the cadence defaults as empty, like the backend', () => {
    expect(normalDays('DAILY', [0, 1, 2, 3, 4, 5, 6])).toEqual([]);
    expect(normalDays('DAILY', [5, 1, 2, 3, 4])).toEqual([1, 2, 3, 4, 5]);
    expect(normalDays('WEEKLY', [1])).toEqual([]);
    expect(normalDays('WEEKLY', [4, 1, 4])).toEqual([1, 4]);
    expect(normalDays('MONTHLY', [1, 2])).toEqual([]);
  });

  it('says the schedule in words', () => {
    expect(scheduleWords('DAILY', choice([0, 1, 2, 3, 4, 5, 6]))).toBe('Every day at 7:00 AM');
    expect(scheduleWords('DAILY', choice([1, 2, 3, 4, 5], null, '06:30'))).toBe('On weekdays at 6:30 AM');
    expect(scheduleWords('WEEKLY', choice([]))).toBe('Every Monday at 7:00 AM');
    expect(scheduleWords('WEEKLY', choice([1, 4], null, '08:30'))).toBe('Every Mon and Thu at 8:30 AM');
    // Sunday reads last: the week starts on Monday
    expect(scheduleWords('WEEKLY', choice([0, 3, 5]))).toBe('Every Wed, Fri and Sun at 7:00 AM');
    expect(scheduleWords('MONTHLY', choice([], null))).toBe('On the 1st at 7:00 AM');
    expect(scheduleWords('MONTHLY', choice([], 22))).toBe('On the 22nd at 7:00 AM');
    expect(scheduleWords('MONTHLY', choice([], LAST_DAY))).toBe('On the last day of the month at 7:00 AM');
    expect(scheduleWords('YEARLY', choice([]))).toBe('On January 1 at 7:00 AM');
  });

  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 23, 28].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '23rd', '28th']);
  });

  it('builds the body: days only for daily and weekly, a month day only for monthly, the time only when changed', () => {
    expect(scheduleBody('DAILY', choice([1, 2, 3, 4, 5]), '07:00')).toEqual({ days: [1, 2, 3, 4, 5], monthDay: null, sendTime: null });
    expect(scheduleBody('WEEKLY', choice([1, 4], null, '08:30'), '07:00')).toEqual({ days: [1, 4], monthDay: null, sendTime: '08:30' });
    expect(scheduleBody('MONTHLY', choice([0, 1, 2, 3, 4, 5, 6], 15), '07:00')).toEqual({ days: [], monthDay: 15, sendTime: null });
    expect(scheduleBody('MONTHLY', choice([], 1), '07:00')).toEqual({ days: [], monthDay: null, sendTime: null });
    expect(scheduleBody('YEARLY', choice([1], 15), '07:00')).toEqual({ days: [], monthDay: null, sendTime: null });
    // A schedule that already had its own time keeps sending it, even at the default
    expect(scheduleBody('DAILY', choice([]), '07:00', true).sendTime).toBe('07:00');
  });

  it('refuses no days and a bad time', () => {
    expect(scheduleProblem('WEEKLY', choice([]))).toBe('Pick at least one day.');
    expect(scheduleProblem('WEEKLY', choice([2]))).toBeNull();
    expect(scheduleProblem('MONTHLY', choice([], 3, ''))).toBe('Enter a time like 07:00.');
    expect(scheduleProblem('MONTHLY', choice([], 3, '24:00'))).toBe('Enter a time like 07:00.');
  });

  it('starts from the stored choice, or the defaults spelled out', () => {
    expect(startingChoice('WEEKLY', undefined, '07:00')).toEqual(choice([1]));
    expect(startingChoice('DAILY', { days: [], monthDay: null, sendTime: '09:15' }, '07:00')).toEqual(choice([0, 1, 2, 3, 4, 5, 6], null, '09:15'));
    expect(startingChoice('MONTHLY', { days: [], monthDay: -1 }, '07:00')).toEqual(choice([0, 1, 2, 3, 4, 5, 6], -1));
    expect(isDefaultSchedule('WEEKLY', choice([1]), '07:00')).toBe(true);
    expect(isDefaultSchedule('WEEKLY', choice([1], null, '07:05'), '07:00')).toBe(false);
  });

  it('reads the default time from the next default send, Manila time', () => {
    expect(defaultSendTime('2026-12-13T23:00:00Z')).toBe('07:00');
    expect(defaultSendTime(undefined)).toBe('07:00');
  });

  it('says what each send covers with custom days', () => {
    expect(coversWords({ dateBasis: 'closed' }, 'WEEKLY', choice([1]))).toBe('Sent every Monday. Covers the previous week.');
    expect(coversWords({ dateBasis: 'closed' }, 'WEEKLY', choice([1, 4]))).toBe('Sent every Mon and Thu. Covers the days since the previous send.');
    expect(coversWords({ dateBasis: 'closed' }, 'MONTHLY', choice([], 15))).toBe('Sent on the 15th. Covers the days since the previous send.');
    expect(coversWords({ dateBasis: 'none' }, 'DAILY', choice([1, 2, 3, 4, 5]))).toBe('Sent on weekdays, as of that morning.');
  });

  it('leads the scheduled list line with the days and time', () => {
    const item = { nextRunAt: '2026-12-13T23:00:00Z', filters: '', skipWhenEmpty: true, pausedReason: null };
    expect(subscriptionLine({ ...item, frequency: 'WEEKLY', days: [1, 4], monthDay: null, sendTime: '07:00' })).toMatch(
      /^Every Mon and Thu at 7:00 AM, next .*7:00 AM, skips empty$/,
    );
    // Without the new fields (an older backend) the line is unchanged
    expect(subscriptionLine(item)).toMatch(/^Next /);
  });
});
