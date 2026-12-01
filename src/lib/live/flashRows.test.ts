import { describe, expect, it } from 'vitest';
import { flashRows } from './flashRows';

// covers: spec 0037 AC-11, AC-12

const key = (r: { id: string }) => r.id;
const rows = (n: number, v = 0) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, v }));

describe('flashRows', () => {
  it('flashes nothing without a previous load', () => {
    expect([...flashRows(null, rows(3), key)]).toEqual([]);
  });

  it('flashes changed and new rows, not unchanged or removed ones', () => {
    const prev = [{ id: 'a', v: 1 }, { id: 'b', v: 1 }, { id: 'c', v: 1 }];
    const next = [{ id: 'a', v: 1 }, { id: 'b', v: 2 }, { id: 'd', v: 1 }];
    expect([...flashRows(prev, next, key)].sort()).toEqual(['b', 'd']);
  });

  it('flashes nothing when more than 10 rows changed', () => {
    expect([...flashRows(rows(11), rows(11, 1), key)]).toEqual([]);
    expect(flashRows(rows(10), rows(10, 1), key).size).toBe(10);
  });
});
