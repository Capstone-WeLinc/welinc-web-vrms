import { afterEach, describe, expect, it, vi } from 'vitest';
import { panelKey, readPanelOpen, writePanelOpen } from './panelState';

const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
});

afterEach(() => store.clear());

describe('panel state', () => {
  it('is open by default and remembers hidden per person', () => {
    expect(readPanelOpen('u1')).toBe(true);
    writePanelOpen('u1', false);
    expect(readPanelOpen('u1')).toBe(false);
    expect(readPanelOpen('u2')).toBe(true);
    expect(panelKey('u1')).toBe('vrms.reports.filtersPanel.u1');
  });
  it('survives storage that throws', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readPanelOpen('u1')).toBe(true);
    expect(() => writePanelOpen('u1', false)).not.toThrow();
  });
});
