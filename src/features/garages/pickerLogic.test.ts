import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defaultLabel,
  filterGarage,
  hidesGaragePicker,
  readOnlyGarageLabel,
  foreignGarageIds,
  foreignReportMessage,
  readyReportPath,
  pickerMode,
  readStoredPick,
  resolvePick,
  takeLegacyGarage,
  writeStoredPick,
} from './pickerLogic';

const G = [
  { id: 'a', name: 'Pulilan' },
  { id: 'b', name: 'Marikina' },
];

describe('garage picker logic', () => {
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
      },
    });
  });

  it('falls back to the default for an unknown or empty pick', () => {
    expect(resolvePick('zzz', G)).toBeNull();
    expect(resolvePick(null, G)).toBeNull();
    expect(resolvePick('b', G)).toBe('b');
  });

  it('picks the mode and default label', () => {
    expect(pickerMode(undefined)).toBe('none');
    expect(pickerMode({ all: false, items: [] })).toBe('none');
    expect(pickerMode({ all: false, items: [G[0]] })).toBe('single');
    expect(pickerMode({ all: false, items: G })).toBe('menu');
    expect(pickerMode({ all: true, items: G })).toBe('menu');
    expect(defaultLabel({ all: true, items: G })).toBe('All garages');
    expect(defaultLabel({ all: false, items: G })).toBe('All my garages');
  });

  it('keeps the pick per person', () => {
    writeStoredPick('u1', 'a');
    expect(readStoredPick('u1')).toBe('a');
    expect(readStoredPick('u2')).toBeNull();
    writeStoredPick('u1', null);
    expect(readStoredPick('u1')).toBeNull();
  });

  it('reads an old garage link once and drops it', () => {
    expect(takeLegacyGarage('?status=open', G)).toBeNull();
    expect(takeLegacyGarage('?garage=a&status=open', G)).toEqual({ garageId: 'a', search: '?status=open' });
    expect(takeLegacyGarage('?garage=zzz', G)).toEqual({ garageId: null, search: '' });
  });
});

describe('report garage rules (spec 0046, AC-22)', () => {
  it('finds the garages a saved report names that are not yours', () => {
    expect(foreignGarageIds('a,zzz', { all: false, items: G })).toEqual(['zzz']);
    expect(foreignGarageIds('zzz', { all: true, items: G })).toEqual([]);
    expect(foreignGarageIds(undefined, { all: false, items: G })).toEqual([]);
  });

  it('words the message and fills the garage into a ready made report', () => {
    expect(foreignReportMessage(['Pulilan'])).toBe("This report is for Pulilan, which isn't one of your garages.");
    expect(readyReportPath('open-tickets', true, 'a')).toBe('/reports/open-tickets?garageId=a');
    expect(readyReportPath('open-tickets', false, 'a')).toBe('/reports/open-tickets');
    expect(readyReportPath('open-tickets', true, undefined)).toBe('/reports/open-tickets');
  });
});

describe('where the top bar picker shows (QA)', () => {
  it('hides on pages with their own garage filter', () => {
    for (const path of ['/audit-logs', '/analytics', '/reports', '/reports/overdue-tickets']) expect(hidesGaragePicker(path)).toBe(true);
    for (const path of ['/', '/repairs', '/repairs/r1', '/reportsx', '/users']) expect(hidesGaragePicker(path)).toBe(false);
  });

  it('reads a limited person their garages as text', () => {
    expect(readOnlyGarageLabel({ all: false, items: [G[0]] })).toBe('Pulilan');
    expect(readOnlyGarageLabel({ all: false, items: G })).toBe('Pulilan, Marikina');
    expect(readOnlyGarageLabel({ all: false, items: [] })).toBeNull();
    expect(readOnlyGarageLabel({ all: true, items: G })).toBeNull();
    expect(readOnlyGarageLabel(undefined)).toBeNull();
  });

  it('keeps a page filter garage only when it is one of the person\u2019s', () => {
    expect(filterGarage('a', G)).toBe('a');
    expect(filterGarage('zz', G)).toBeUndefined();
    expect(filterGarage('', G)).toBeUndefined();
  });
});
