import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('./axios', () => ({ default: api }));

import { getReferrals } from './referralsApi';

// Spec 0029, AC-7: one status reads as it always did, several go as one comma list
describe('getReferrals', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.get.mockResolvedValue({ data: { items: [], nextCursor: null, waitingCount: 0 } });
  });

  it('sends the statuses in one status parameter', async () => {
    await getReferrals({ statuses: ['WAITING'], limit: 100 });
    await getReferrals({ statuses: ['OPENED_TICKET', 'ADDED_TO_TICKET'], limit: 25, garageId: 'g1' }, { quiet: true, background: true });

    expect(api.get.mock.calls).toEqual([
      ['/vrms/referrals', { params: { status: 'WAITING', limit: 100 }, quiet: undefined, background: undefined }],
      ['/vrms/referrals', { params: { status: 'OPENED_TICKET,ADDED_TO_TICKET', limit: 25, garageId: 'g1' }, quiet: true, background: true }],
    ]);
  });
});
