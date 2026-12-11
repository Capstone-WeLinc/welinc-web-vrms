import { describe, expect, it } from 'vitest';
import type { TeamMember } from '../../../types';
import { hasNoGarage, noGarageCount, sameIds } from './garagesHandled';

function person(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'u1',
    name: 'Test Person',
    email: 'test@example.com',
    picture: null,
    roles: [],
    temporaryRoles: [],
    isActive: true,
    deleted: false,
    ...overrides,
  };
}

describe('no garage', () => {
  it('only a limited person with none counts', () => {
    expect(hasNoGarage(person({ limited: true, garages: [] }))).toBe(true);
    expect(hasNoGarage(person({ limited: true }))).toBe(true);
    expect(hasNoGarage(person({ limited: true, garages: [{ id: 'g', name: 'Marikina' }] }))).toBe(false);
    expect(hasNoGarage(person({ limited: false, garages: [] }))).toBe(false);
    expect(hasNoGarage(person())).toBe(false);
  });

  it('counts active people only', () => {
    const users = [
      person({ id: 'a', limited: true, garages: [] }),
      person({ id: 'b', limited: true, garages: [], isActive: false }),
      person({ id: 'c', limited: true, garages: [], deleted: true }),
      person({ id: 'd', limited: true, garages: [{ id: 'g', name: 'Marikina' }] }),
    ];
    expect(noGarageCount(users)).toBe(1);
    expect(noGarageCount([])).toBe(0);
  });

});

describe('id helpers', () => {
  it('compares ignoring order', () => {
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameIds(['a'], ['a', 'b'])).toBe(false);
  });
});
