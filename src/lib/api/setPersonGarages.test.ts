import { beforeEach, describe, expect, it, vi } from 'vitest';

const put = vi.hoisted(() => vi.fn());
vi.mock('./axios', () => ({ default: { put } }));

import { setPersonGarages } from './vrmsConfigApi';

describe('setPersonGarages', () => {
  beforeEach(() => put.mockReset());

  it('sends the ids in garageIds and returns the saved garages', async () => {
    put.mockResolvedValue({ data: { garages: [{ id: 'a', name: 'Marikina' }] } });
    await expect(setPersonGarages('auth-1', ['a'])).resolves.toEqual([{ id: 'a', name: 'Marikina' }]);
    expect(put).toHaveBeenCalledWith('/vrms/people/auth-1/garages', { garageIds: ['a'] }, { quiet: true });
  });

  it('sends an empty list to clear them', async () => {
    put.mockResolvedValue({ data: { garages: [] } });
    await setPersonGarages('auth-1', []);
    expect(put.mock.calls[0][1]).toEqual({ garageIds: [] });
  });
});
