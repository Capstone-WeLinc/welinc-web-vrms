import { describe, expect, it } from 'vitest';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { targetPath } from '@/lib/notifications/notificationDisplay';
import { exportBlocked, failureReason, formatCell, inView, searchReports, subscriptionLine, nextSendWords } from './reports';

const report = (key: string, title: string, group: ReportInfo['group']): ReportInfo => ({
  key,
  title,
  group,
  description: `${title} list`,
  dateBasis: 'none',
  frequencies: ['DAILY'],
});
const reports = [report('overdue-tickets', 'Overdue tickets', 'Daily operations'), report('repair-costs', 'Repair costs', 'Costs')];

describe('reports landing rules (spec 0041)', () => {
  it('says when a subscription sends next, or why it is paused (AC-40)', () => {
    const item = { nextRunAt: '2026-12-05T23:00:00Z', filters: '', skipWhenEmpty: false, pausedReason: null };
    expect(subscriptionLine(item)).toMatch(/^Next .*07:00/);
    expect(subscriptionLine({ ...item, pausedReason: 'NO_ACCESS' })).toMatch(/^Paused/);
  });

  it('links a report notice to the report and its period (AC-37)', () => {
    const target = { type: 'REPORT', id: 's1' };
    expect(targetPath(target, { reportKey: 'repair-costs', from: '2026-11-01', to: '2026-12-01' })).toBe(
      '/reports/repair-costs?period=custom&from=2026-11-01&to=2026-12-01',
    );
    expect(targetPath({ type: 'REPORT_SUBSCRIPTIONS', id: 's1' })).toBe('/reports#scheduled');
  });

  it('searches names and descriptions, ignoring case (AC-47)', () => {
    expect(searchReports(reports, 'COSTS').map((r) => r.key)).toEqual(['repair-costs']);
    expect(searchReports(reports, ' ')).toHaveLength(2);
    expect(searchReports(reports, 'nothing')).toEqual([]);
  });

  it('narrows to favorites or a group', () => {
    expect(inView(reports, 'favorites', ['repair-costs']).map((r) => r.key)).toEqual(['repair-costs']);
    expect(inView(reports, 'Daily operations', []).map((r) => r.key)).toEqual(['overdue-tickets']);
  });

  it('formats cells', () => {
    expect(formatCell(14250, 'peso')).toBe('₱14,250');
    expect(formatCell(81.5, 'percent')).toBe('81.5%');
    expect(formatCell(null, 'int')).toBe('');
  });

  it('blocks PDF above 2,000 rows and everything above 100,000 (AC-21, AC-22)', () => {
    expect(exportBlocked('pdf', 2000)).toBeNull();
    expect(exportBlocked('pdf', 12480)).toContain('12,480');
    expect(exportBlocked('xlsx', 12480)).toBeNull();
    expect(exportBlocked('csv', 100_001)).toContain('Narrow the filters');
  });

  it('words a failed export', () => {
    expect(failureReason('ok')).toBeNull();
    expect(failureReason('failed: PDF_TOO_MANY_ROWS')).toBe('Too many rows for PDF');
    expect(failureReason('failed: ERROR')).toBe('The export failed');
  });
});

describe('nextSendWords', () => {
  // 12:00 on Dec 8 in Manila
  const now = new Date('2026-12-08T04:00:00Z');

  it('names today and tomorrow, and dates the rest', () => {
    expect(nextSendWords('2026-12-08T09:00:00Z', now)).toBe('today at 17:00');
    expect(nextSendWords('2026-12-08T23:00:00Z', now)).toBe('tomorrow at 07:00');
    expect(nextSendWords('2026-12-13T23:00:00Z', now)).toMatch(/^Mon.*14.* at 07:00$/);
  });
});
