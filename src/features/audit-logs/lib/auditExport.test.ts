import { describe, expect, it } from 'vitest';
import { exportBlocked, exportParams, hasNarrowing, rowsWords } from './auditExport';

const filtered = { from: '2026-12-01', to: '2026-12-08', garageId: 'g1', people: 'p1', q: undefined };

describe('audit export menu (QA)', () => {
  it('sends every filter, or only the dates and the garage', () => {
    expect(exportParams('filtered', filtered, 'pdf')).toEqual({ ...filtered, format: 'pdf' });
    expect(exportParams('range', filtered, 'csv')).toEqual({ from: '2026-12-01', to: '2026-12-08', garageId: 'g1', format: 'csv' });
  });

  it('knows when the filters narrow more than the dates', () => {
    expect(hasNarrowing(filtered)).toBe(true);
    expect(hasNarrowing({ from: 'a', to: 'b', garageId: 'g1', q: undefined })).toBe(false);
  });

  it('blocks an empty export, one over 100,000, and a PDF over 2,000', () => {
    expect(exportBlocked(null, 'csv')).toBeNull();
    expect(exportBlocked(0, 'csv')).toBe('Nothing to export.');
    expect(exportBlocked(2_001, 'csv')).toBeNull();
    expect(exportBlocked(2_001, 'pdf')).toMatch(/PDF holds up to 2,000/);
    expect(exportBlocked(100_001, 'csv')).toMatch(/up to 100,000/);
  });

  it('counts in words', () => {
    expect(rowsWords(1)).toBe('1 change');
    expect(rowsWords(12_340)).toBe('12,340 changes');
  });
});
