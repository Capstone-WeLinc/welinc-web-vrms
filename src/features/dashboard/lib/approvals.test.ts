import { describe, expect, it } from 'vitest';
import { waitingForApproval } from './approvals';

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
