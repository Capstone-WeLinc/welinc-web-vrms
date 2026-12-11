import { describe, expect, it } from 'vitest';
import { onMechanicRoster, vrmsRoles } from './accountStatus';
import type { TeamMember } from '../../../types';

// Spec 0004, AC-17 and suite spec 0018 child 0002, AC-34.

function roles(list: { role: string; system: 'VRMS' | 'VMMS' | 'BMS' }[]) {
  return { roles: list as TeamMember['roles'] };
}

describe('vrmsRoles and onMechanicRoster', () => {
  it('reads only the VRMS roles, in the order sent (AC-17)', () => {
    const user = roles([
      { role: 'OPERATIONS', system: 'VMMS' },
      { role: 'CHIEF_MECHANIC', system: 'VRMS' },
    ]);
    expect(vrmsRoles(user)).toEqual(['CHIEF_MECHANIC']);
  });

  // covers: suite spec 0018 child 0002 AC-34 (roster membership, never a role code)
  it('puts on the roster exactly the people the workload has a row for', () => {
    const workload = new Map([['u-1', {}]]);
    expect(onMechanicRoster({ id: 'u-1' }, workload)).toBe(true);
    expect(onMechanicRoster({ id: 'u-2' }, workload)).toBe(false);
    expect(onMechanicRoster({ id: 'u-1' }, null)).toBe(false);
  });
});
