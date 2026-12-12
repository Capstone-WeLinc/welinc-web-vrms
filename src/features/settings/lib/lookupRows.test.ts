import { describe, expect, it } from 'vitest';
import { categoryDetail, findRows, FOLD_FROM, FOLD_TO, foldRows, guidesText } from './lookupRows';

const names = (n: number) => Array.from({ length: n }, (_, i) => `Row ${i + 1}`);

describe('findRows', () => {
  const rows = ['Brake pads Brakes', 'Brake lines Brakes', 'Fan belt Engine'];
  it('keeps rows with every typed word, in any order and case', () => {
    expect(findRows(rows, ' brakes LINES ', (r) => r)).toEqual(['Brake lines Brakes']);
    expect(findRows(rows, 'gearbox', (r) => r)).toEqual([]);
  });
  it('keeps everything without a search', () => {
    expect(findRows(rows, '  ', (r) => r)).toBe(rows);
  });
});

describe('foldRows', () => {
  it('folds only a long list, and never hides just a few rows', () => {
    expect(foldRows(names(FOLD_FROM - 1), false, false)).toEqual({ shown: names(FOLD_FROM - 1), folds: false });
    expect(foldRows(names(FOLD_FROM), false, false)).toEqual({ shown: names(FOLD_TO), folds: true });
  });
  it('shows every row once expanded, and keeps the button to fold again', () => {
    expect(foldRows(names(20), true, false)).toEqual({ shown: names(20), folds: true });
  });
  it('shows every match of a search', () => {
    expect(foldRows(names(20), false, true)).toEqual({ shown: names(20), folds: false });
  });
});

describe('phone second lines', () => {
  it('counts guides and adds the fix time when there is one', () => {
    expect(guidesText(1)).toBe('1 guide');
    expect(categoryDetail({ fixHours: 1.5, entryCount: 14 })).toBe('1.5 h fix time · 14 guides');
    expect(categoryDetail({ fixHours: null, entryCount: 0 })).toBe('0 guides');
  });
});
