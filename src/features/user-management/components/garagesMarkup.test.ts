import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TeamMember } from '../../../types';
import { personGarages } from '../lib/personGarages';
import { UserGaragesCell } from './UserGaragesCell';

const base: TeamMember = {
  id: 'u1',
  name: 'Test Person',
  email: 'test@example.com',
  picture: null,
  roles: [],
  temporaryRoles: [],
  isActive: true,
  deleted: false,
};
// Spec 0050: the cell renders the Garage rule's view; an empty workload map puts nobody on the roster
const cell = (user: Partial<TeamMember>) => renderToStaticMarkup(createElement(UserGaragesCell, { view: personGarages({ ...base, ...user }, new Map()) }));

describe('UserGaragesCell', () => {
  it('shows All garages for a person who is not limited and off the roster', () => {
    const html = cell({});
    expect(html).not.toContain('No garage');
    expect(html).toContain('All garages');
  });
  it('shows No garage in the warning style when empty', () => {
    const html = cell({ limited: true, garages: [] });
    expect(html).toContain('No garage');
    expect(html).toContain('text-warning');
  });
  it('shows one garage', () => {
    expect(cell({ limited: true, garages: [{ id: 'a', name: 'Marikina' }] })).toContain('Marikina');
  });
  it('shows several garages by name', () => {
    expect(
      cell({
        limited: true,
        garages: [
          { id: 'a', name: 'Marikina' },
          { id: 'b', name: 'Pulilan' },
        ],
      }),
    ).toContain('Marikina, Pulilan');
  });
});
