import { describe, expect, it } from 'vitest';
import type { ReportInfo } from '@/lib/api/reportsApi';
import { exportBlocked, failureReason, formatCell, inView, searchReports } from './reports';

const report = (key: string, title: string, group: ReportInfo['group']): ReportInfo => ({
  key,
  title,
  group,
  description: `${title} list`,
  dateBasis: 'none',
});
const reports = [report('overdue-tickets', 'Overdue tickets', 'Daily operations'), report('repair-costs', 'Repair costs', 'Costs')];

describe('reports landing rules (spec 0041)', () => {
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
