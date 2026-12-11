import { describe, expect, it } from 'vitest';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { targetPath } from '@/lib/notifications/notificationDisplay';
import { exportBlocked, landingQuery, failureReason, formatCell, inView, searchReports, subscriptionLine, nextSendWords } from './reports';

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

describe('holds report formatting (spec 0049, AC-24)', async () => {
  const { breakdownCell, DATE_BASIS, isNumericColumn } = await import('./reports');
  const { captionText, splitTiles, splitFilters, FILTER_LABELS } = await import('./reportView');
  const { parseQuery, toParams } = await import('./reportQuery');

  it('reads a duration as days and hours and right aligns it', () => {
    expect(formatCell(3185, 'duration')).toBe('2 d 5 h');
    expect(formatCell(null, 'duration')).toBe('');
    expect(breakdownCell(null, 'duration')).toBe('–');
    expect(isNumericColumn('duration')).toBe(true);
    expect(isNumericColumn('text')).toBe(false);
  });

  it('names the start date basis', () => {
    expect(DATE_BASIS.started).toBe('By start date');
  });

  it('puts holds in the headline and the top reason as words in the caption', () => {
    const tiles = [
      { id: 'holds', label: 'Holds', type: 'int' as const, value: 12 },
      { id: 'totalTime', label: 'Total time on hold', type: 'duration' as const, value: 4380 },
      { id: 'lateShare', label: 'Past their expected date', type: 'percent' as const, value: 25 },
      { id: 'topReason', label: 'Top reason', type: 'text' as const, value: 'Waiting for parts' },
    ];
    const parts = splitTiles('holds', tiles)!;
    expect(parts.head.id).toBe('holds');
    expect(parts.caption.map((t) => captionText('holds', t, tiles))).toEqual([
      '3 d 1 h total time on hold',
      '25% past their expected date',
      'Top reason: Waiting for parts',
    ]);
  });

  it('offers the decision filter after the reason', () => {
    expect(FILTER_LABELS.decision).toBe('Decision');
    const { panel, more } = splitFilters(['period', 'garageId', 'reasonId', 'decision']);
    expect([...panel, ...more]).toEqual(['period', 'garageId', 'reasonId', 'decision']);
  });

  it('keeps the decision filter in the address', () => {
    const query = parseQuery(new URLSearchParams('decision=PENDING,REJECTED'));
    expect(query.filters.decision).toEqual(['PENDING', 'REJECTED']);
    expect(toParams(query).get('decision')).toBe('PENDING,REJECTED');
  });
});

describe('landingQuery', () => {
  it('sends the landing garage only to a report that narrows by garage', () => {
    expect(landingQuery({ filters: ['garageId', 'status'] }, 'g1')).toBe('garageId=g1');
    expect(landingQuery({ filters: ['status'] }, 'g1')).toBeUndefined();
    expect(landingQuery({ filters: ['garageId'] }, undefined)).toBeUndefined();
  });
});
