import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('./axios', () => ({ default: api }));
vi.mock('../navCounts', () => ({ refreshNavCounts: vi.fn() }));

import { getHoldPartsToAdd, getHoldReasons } from './holdsApi';

// Spec 0049, AC-1 and AC-18: the two reads the hold screens rely on

describe('hold reads', () => {
  beforeEach(() => api.get.mockReset());

  it('reads the offered hold part lines of a ticket', async () => {
    const line = { id: 'p1', holdId: 'h1', name: 'Clutch kit', quantity: 1, supplier: null };
    api.get.mockResolvedValue({ data: [line] });
    await expect(getHoldPartsToAdd('t 1')).resolves.toEqual([line]);
    expect(api.get).toHaveBeenCalledWith('/vrms/repairs/t%201/hold-parts');
  });

  it('reads the hold reasons with their code', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'r1', name: 'Waiting for parts', code: 'parts' }] });
    const [reason] = await getHoldReasons();
    expect(api.get).toHaveBeenCalledWith('/vrms/lookups/hold_reason');
    expect(reason.code).toBe('parts');
  });
});
