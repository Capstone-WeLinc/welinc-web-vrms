import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TeamMember } from '../../../types';
import { PersonGaragesField } from './PersonGaragesField';
import { UserGaragesCell } from './UserGaragesCell';
import { UserNoGarageLine } from './UserNoGarageLine';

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
const cell = (user: Partial<TeamMember>) => renderToStaticMarkup(createElement(UserGaragesCell, { user: { ...base, ...user } }));

describe('UserGaragesCell', () => {
  it('shows nothing for a person who is not limited', () => {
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

describe('UserNoGarageLine', () => {
  const line = (count: number) =>
    renderToStaticMarkup(createElement(UserNoGarageLine, { count, selected: false, onSelect: () => undefined }));
  it('is hidden at zero', () => expect(line(0)).toBe(''));
  it('counts one', () => expect(line(1)).toContain('1 person has no garage'));
  it('counts several', () => expect(line(4)).toContain('4 people have no garage'));
});

describe('PersonGaragesField', () => {
  const garages = [{ id: 'a', name: 'Marikina' }];
  it('edit mode lists a checkbox and Save, with the Home garage hint', () => {
    const html = renderToStaticMarkup(
      createElement(PersonGaragesField, { authUserId: 'u1', mode: 'edit', garages, onChanged: () => undefined }),
    );
    expect(html).toContain('Garages they handle');
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('Save garages');
    expect(html).toContain('Home garage is where a mechanic works');
  });
  it('view mode has no checkbox or Save', () => {
    const html = renderToStaticMarkup(
      createElement(PersonGaragesField, { authUserId: 'u1', mode: 'view', garages, onChanged: () => undefined }),
    );
    expect(html).toContain('Marikina');
    expect(html).not.toContain('checkbox');
    expect(html).not.toContain('Save garages');
  });
});
