import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { clockWords } from '../lib/reports';
import { ScheduleWhen } from './ScheduleWhen';

const render = (frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY', days: number[], monthDay: number | null = null, sendTime = '08:30') =>
  renderToStaticMarkup(createElement(ScheduleWhen, { frequency, value: { days, monthDay, sendTime }, onChange: () => {} }));

const pressedDays = (html: string) =>
  [...html.matchAll(/aria-pressed="true"[^>]*aria-label="(\w+day)"|aria-label="(\w+day)"[^>]*aria-pressed="true"/g)].map((m) => m[1] ?? m[2]);

describe('ScheduleWhen', () => {
  it('offers every day, weekdays or picked days for a daily report', () => {
    const html = render('DAILY', [1, 2, 3, 4, 5]);
    expect(html).toContain('Every day');
    expect(html).toContain('Pick days');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Weekdays</);
    // Weekdays is a preset: no day toggles until Pick days
    expect(html).not.toContain('aria-label="Monday"');
  });

  it('shows the day toggles for any other set of days, Monday first', () => {
    const html = render('DAILY', [1, 3, 6]);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Pick days</);
    const labels = [...html.matchAll(/aria-label="(\w+day)"/g)].map((m) => m[1]);
    expect(labels).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
    expect(pressedDays(html).sort()).toEqual(['Monday', 'Saturday', 'Wednesday']);
  });

  it('toggles each day for a weekly report, Monday on by default', () => {
    expect(pressedDays(render('WEEKLY', [1, 4])).sort()).toEqual(['Monday', 'Thursday']);
    expect(pressedDays(render('WEEKLY', []))).toEqual(['Monday']);
  });

  it('picks a monthly day from a grid of 1 to 28 and the last day', () => {
    const html = render('MONTHLY', [], 15);
    expect(html).toContain('Day of the month');
    expect(html.match(/role="radio"/g)).toHaveLength(29);
    expect(html).toMatch(/aria-checked="true"[^>]*aria-label="The 15th"/);
    expect(html).toContain('Last day of the month');
  });

  it('offers common times as chips and any half hour in a list, in Philippine time', () => {
    const yearly = render('YEARLY', [], null, '07:00');
    expect(yearly).not.toContain('Day of the month');
    expect(yearly).not.toContain('Which days');
    expect(yearly).toMatch(/aria-pressed="true"[^>]*>7:00 AM</);
    expect(yearly).toContain('5:00 PM');
    expect(yearly).toContain('Philippine time');
    expect(render('YEARLY', [], null, '08:30')).toContain('8:30 AM');
  });

  it('writes times the way people say them', () => {
    expect(clockWords('00:00')).toBe('12:00 AM');
    expect(clockWords('12:30')).toBe('12:30 PM');
    expect(clockWords('17:05')).toBe('5:05 PM');
  });
});
