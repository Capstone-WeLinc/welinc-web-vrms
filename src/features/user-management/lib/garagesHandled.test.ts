import { describe, expect, it } from 'vitest';
import type { TeamMember } from '../../../types';
import { garagesFieldMode, hasNoGarage, noGarageCount, noGarageLine, sameIds, toggleId } from './garagesHandled';
import { matchesUserFilters, readUserListState, writeUserListState, DEFAULT_USER_FILTERS } from './userFilters';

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

  it('words the line for one and several', () => {
    expect(noGarageLine(1)).toBe('1 person has no garage');
    expect(noGarageLine(3)).toBe('3 people have no garage');
  });
});

describe('garagesFieldMode', () => {
  const limited = person({ limited: true });
  it('edits another person with the key', () => expect(garagesFieldMode(limited, false, true)).toBe('edit'));
  it('hides on your own row', () => expect(garagesFieldMode(limited, true, true)).toBe('hidden'));
  it('is read only without the key', () => expect(garagesFieldMode(limited, false, false)).toBe('view'));
  it('hides for a person who is not limited', () => expect(garagesFieldMode(person(), false, true)).toBe('hidden'));
});

describe('id helpers', () => {
  it('toggles an id on and off', () => {
    expect(toggleId(['a'], 'b', true)).toEqual(['a', 'b']);
    expect(toggleId(['a', 'b'], 'a', false)).toEqual(['b']);
    expect(toggleId(['a'], 'a', true)).toEqual(['a']);
  });
  it('compares ignoring order', () => {
    expect(sameIds(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameIds(['a'], ['a', 'b'])).toBe(false);
  });
});

describe('?garages=none filter', () => {
  it('round trips through the URL and defaults out', () => {
    const state = readUserListState(new URLSearchParams('garages=none'));
    expect(state.filters.garages).toBe('none');
    expect(writeUserListState(state.filters, 1).toString()).toBe('garages=none');
    expect(readUserListState(new URLSearchParams('garages=x')).filters.garages).toBe('all');
    expect(writeUserListState(DEFAULT_USER_FILTERS, 1).toString()).toBe('');
  });

  it('keeps only limited people with none', () => {
    const filters = { ...DEFAULT_USER_FILTERS, garages: 'none' as const };
    expect(matchesUserFilters(person({ limited: true, garages: [] }), filters)).toBe(true);
    expect(matchesUserFilters(person({ limited: true, garages: [{ id: 'g', name: 'Marikina' }] }), filters)).toBe(false);
    expect(matchesUserFilters(person(), filters)).toBe(false);
  });
});
