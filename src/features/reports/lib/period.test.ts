import { describe, expect, it } from 'vitest';
import { customError, fromPicker, presetRange, readableDay, resolvedText, monthText, toPicker } from './period';

// 2026-12-08 12:00 in Manila
const now = new Date('2026-12-08T04:00:00Z');

describe('presetRange', () => {
  it('resolves every preset in Manila dates', () => {
    expect(presetRange('today', now)).toEqual({ from: '2026-12-08', to: '2026-12-09' });
    expect(presetRange('yesterday', now)).toEqual({ from: '2026-12-07', to: '2026-12-08' });
    expect(presetRange('this_week', now)).toEqual({ from: '2026-12-07', to: '2026-12-14' });
    expect(presetRange('last_week', now)).toEqual({ from: '2026-11-30', to: '2026-12-07' });
    expect(presetRange('this_month', now)).toEqual({ from: '2026-12-01', to: '2027-01-01' });
    expect(presetRange('last_month', now)).toEqual({ from: '2026-11-01', to: '2026-12-01' });
    expect(presetRange('this_year', now)).toEqual({ from: '2026-01-01', to: '2027-01-01' });
    expect(presetRange('last_year', now)).toEqual({ from: '2025-01-01', to: '2026-01-01' });
    expect(presetRange('custom', now)).toBeNull();
  });

  it('uses the Manila day, not the UTC day', () => {
    // 2026-12-31 17:00 UTC is already Jan 1 in Manila
    expect(presetRange('today', new Date('2026-12-31T17:00:00Z'))).toEqual({ from: '2027-01-01', to: '2027-01-02' });
  });
});

describe('resolvedText', () => {
  it('shows the last included day, not the exclusive end', () => {
    expect(resolvedText('2026-11-01', '2026-12-01')).toBe('Nov 1 – Nov 30, 2026');
    expect(resolvedText('2026-12-08', '2026-12-09')).toBe('Dec 8, 2026');
    expect(resolvedText('2025-12-01', '2026-02-01')).toBe('Dec 1, 2025 – Jan 31, 2026');
  });
  it('is empty for bad input', () => {
    expect(resolvedText('', '2026-12-01')).toBe('');
    expect(readableDay('2026-02-30')).toBe('');
  });
});

describe('customError', () => {
  it('follows the BAD_PERIOD rules', () => {
    expect(customError('', '2026-12-01')).toBe('Pick both dates');
    expect(customError('2026-12-01', '2026-12-01')).toBe('The start must be before the end');
    expect(customError('2020-01-01', '2026-01-01')).toBe('A period holds at most 5 years');
    expect(customError('2026-11-01', '2026-12-01')).toBeNull();
  });
});

describe('monthText', () => {
  it('names a whole month in Manila time, across the year end', () => {
    expect(monthText('this_month', new Date('2026-11-30T17:00:00Z'))).toBe('Dec 2026');
    expect(monthText('last_month', new Date('2027-01-05T00:00:00Z'))).toBe('Dec 2026');
    expect(monthText('this_week', new Date('2026-12-08T00:00:00Z'))).toBe('');
  });
});

describe('custom date boxes', () => {
  it('keeps the last picked day in the report', () => {
    const range = fromPicker({ from: '2026-12-01', last: '2026-12-31' });
    expect(range).toEqual({ from: '2026-12-01', to: '2027-01-01' });
    expect(resolvedText(range.from, range.to)).toBe('Dec 1 – Dec 31, 2026');
    expect(toPicker(range)).toEqual({ from: '2026-12-01', last: '2026-12-31' });
  });

  it('allows a single day and still refuses a start after the end', () => {
    const one = fromPicker({ from: '2026-12-08', last: '2026-12-08' });
    expect(customError(one.from, one.to)).toBeNull();
    const backwards = fromPicker({ from: '2026-12-09', last: '2026-12-08' });
    expect(customError(backwards.from, backwards.to)).toBe('The start must be before the end');
  });

  it('leaves an empty box empty', () => {
    expect(toPicker({ from: '', to: '' })).toEqual({ from: '', last: '' });
    expect(fromPicker({ from: '', last: '' })).toEqual({ from: '', to: '' });
  });
});
