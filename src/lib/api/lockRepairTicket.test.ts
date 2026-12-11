import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ patch: vi.fn() }));
const refreshNavCounts = vi.hoisted(() => vi.fn());
vi.mock('./axios', () => ({ default: api }));
vi.mock('../navCounts', () => ({ refreshNavCounts }));

import { lockRepairTicket } from './repairApi';

describe('lockRepairTicket (F3)', () => {
  beforeEach(() => {
    api.patch.mockReset();
    refreshNavCounts.mockReset();
  });

  it('sends PATCH /vrms/repairs/:id/status with the same CLOSED status and lastUpdatedAt', async () => {
    const response = { id: 'rep-1', status: 'CLOSED', isUnlocked: false };
    api.patch.mockResolvedValue({ data: response });

    const result = await lockRepairTicket({
      id: 'rep-1',
      status: 'CLOSED',
      updatedAt: '2026-12-12T04:00:00.000Z',
    });

    expect(api.patch).toHaveBeenCalledWith('/vrms/repairs/rep-1/status', {
      status: 'CLOSED',
      lastUpdatedAt: '2026-12-12T04:00:00.000Z',
    });
    expect(refreshNavCounts).toHaveBeenCalledTimes(1);
    expect(result).toEqual(response);
  });

  it('sends PATCH status with CANCELLED when relocking an unlocked cancelled ticket', async () => {
    const response = { id: 'rep-2', status: 'CANCELLED', isUnlocked: false };
    api.patch.mockResolvedValue({ data: response });

    await lockRepairTicket({
      id: 'rep-2',
      status: 'CANCELLED',
      updatedAt: '2026-12-12T05:00:00.000Z',
    });

    expect(api.patch).toHaveBeenCalledWith('/vrms/repairs/rep-2/status', {
      status: 'CANCELLED',
      lastUpdatedAt: '2026-12-12T05:00:00.000Z',
    });
  });
});
