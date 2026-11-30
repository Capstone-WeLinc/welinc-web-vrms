import { describe, expect, it } from 'vitest';
import { closedBy } from './closedBy';

describe('closedBy (spec 0033, AC-5)', () => {
  it('reads a Chief’s check, an override and no verifier apart', () => {
    expect(closedBy({ status: 'CLOSED', verifiedByName: 'Ramon Villanueva' })).toEqual({ kind: 'verified', name: 'Ramon Villanueva' });
    expect(closedBy({ status: 'CLOSED', verifiedByName: null, closedByOverride: true, closedByOverrideName: 'Ana Reyes' })).toEqual({
      kind: 'override',
      name: 'Ana Reyes',
    });
    expect(closedBy({ status: 'CLOSED', verifiedByName: null, closedByOverride: false })).toEqual({ kind: 'none' });
  });

  it('is null for a ticket that is not Closed', () => {
    expect(closedBy({ status: 'CANCELLED', closedByOverride: false })).toBeNull();
    expect(closedBy({ status: 'IN_PROGRESS', verifiedByName: 'Old verifier' })).toBeNull();
  });
});
