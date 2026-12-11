import { describe, expect, it } from 'vitest';
import { hasUneditableRoles } from './accountStatus';
import type { TeamMember } from '../../../types';

// Spec 0004, AC-20: the role filter and the fallback lock follow welinc-auth's catalog, not a
// fixed list in the web app.

const CATALOG = ['ADMIN', 'CHIEF_MECHANIC', 'MECHANIC'];

function user(roles: { role: string; system: 'VRMS' | 'VMMS' }[]): TeamMember {
  return {
    id: 'pedro',
    name: 'Pedro',
    email: 'pedro@welinc.com',
    picture: null,
    isActive: true,
    deleted: false,
    roles: roles as TeamMember['roles'],
    temporaryRoles: [],
  };
}

describe('hasUneditableRoles', () => {
  it('is false for one catalog role', () => {
    expect(hasUneditableRoles(user([{ role: 'CHIEF_MECHANIC', system: 'VRMS' }]), CATALOG)).toBe(false);
  });

  it('locks a role the catalog does not list, and more than one VRMS role', () => {
    expect(hasUneditableRoles(user([{ role: 'DRIVER', system: 'VRMS' }]), CATALOG)).toBe(true);
    expect(
      hasUneditableRoles(
        user([
          { role: 'ADMIN', system: 'VRMS' },
          { role: 'MECHANIC', system: 'VRMS' },
        ]),
        CATALOG,
      ),
    ).toBe(true);
  });

  it('ignores roles in other systems', () => {
    expect(hasUneditableRoles(user([{ role: 'MECHANIC', system: 'VRMS' }, { role: 'OPERATIONS', system: 'VMMS' }]), CATALOG)).toBe(false);
  });
});
