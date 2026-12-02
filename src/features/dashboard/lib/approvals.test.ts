import { describe, expect, it } from 'vitest';
import { atOutsideShops, waitingForApproval } from './approvals';

// Spec 0038, 0004 AC-47: the dashboard's Waiting for your approval list.

const row = (id: string, status: string, at: string, closedBy: string | null = 'chief') =>
  ({ id, status, statusChangedAt: at, outsourceClosedByUserId: closedBy }) as never;

describe('waitingForApproval', () => {
  it('keeps Pending approval tickets someone else closed, oldest first', () => {
    const rows = [
      row('b', 'PENDING_APPROVAL', '2026-12-03T05:00:00Z'),
      row('mine', 'PENDING_APPROVAL', '2026-12-01T05:00:00Z', 'me'),
      row('c', 'OUTSOURCED', '2026-12-01T05:00:00Z'),
      row('a', 'PENDING_APPROVAL', '2026-12-02T05:00:00Z'),
    ];
    expect(waitingForApproval(rows, 'me').map((t: { id: string }) => t.id)).toEqual(['a', 'b']);
  });
});

describe('atOutsideShops (spec 0038, 0001 AC-13)', () => {
  it('counts shop tickets and the ones past the return date, never one waiting for approval', () => {
    const now = Date.parse('2026-12-05T00:00:00Z');
    const t = (status: string, dueAt: string | null) => ({ status, dueAt }) as never;
    expect(
      atOutsideShops(
        [t('OUTSOURCED', '2026-12-04T00:00:00Z'), t('OUTSOURCED', '2026-12-06T00:00:00Z'), t('PENDING_APPROVAL', '2026-12-01T00:00:00Z'), t('OPEN', null)],
        now,
      ),
    ).toEqual({ count: 3, late: 1 });
  });
});
