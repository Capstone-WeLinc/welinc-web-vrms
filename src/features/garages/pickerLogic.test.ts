import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defaultLabel,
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
