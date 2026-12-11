import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ScheduleWhen } from './ScheduleWhen';

const render = (frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY', days: number[], monthDay: number | null = null) =>
  renderToStaticMarkup(createElement(ScheduleWhen, { frequency, value: { days, monthDay, sendTime: '08:30' }, onChange: () => {} }));

describe('ScheduleWhen (QA Dec 2026)', () => {
  it('offers every day or weekdays for a daily report', () => {
    const html = render('DAILY', [1, 2, 3, 4, 5]);
    expect(html).toContain('Every day');
    expect(html).toMatch(/aria-pressed="true"[^>]*>Weekdays only/);
  });

  it('toggles each day for a weekly report, Monday first', () => {
    const html = render('WEEKLY', [1, 4]);
    const labels = [...html.matchAll(/aria-label="(\w+day)"/g)].map((m) => m[1]);
    expect(labels).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
  });

  it('asks for a day of the month only for a monthly report, and always the time', () => {
    expect(render('MONTHLY', [], 15)).toContain('Day of the month');
    const yearly = render('YEARLY', []);
    expect(yearly).not.toContain('Day of the month');
    expect(yearly).not.toContain('Which days');
    expect(yearly).toContain('value="08:30"');
    expect(yearly).toContain('Philippine time');
  });
});
