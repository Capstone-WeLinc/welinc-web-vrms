import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { RepairListFilters } from '../components/RepairListFilters';
import { ALL_MECHANICS, matchMechanicOptions, mechanicFilterOptions } from './mechanicFilter';

const marikina = { id: 'g1', name: 'Marikina' };
const pulilan = { id: 'g3', name: 'Pulilan' };
const m = (id: string, name: string, garage: MechanicOption['garage'], email: string | null = null): MechanicOption => ({
  id,
  name,
  garage,
  email,
  isAvailable: true,
  openCount: 1,
  busy: false,
});
const mechanics = [
  m('m1', 'Ramon Villanueva', pulilan, 'ramon.v@welinc.com'),
  m('m2', 'Rommel Cruz', marikina, 'rommel.cruz@welinc.com'),
  m('m3', 'Dennis Aquino', null),
  m('m4', 'Arnel Bautista', marikina, 'arnel@welinc.com'),
];

// covers: Samuel's list feedback (Dec 2026), searchable Mechanic filter; spec 0040 order
describe('mechanicFilterOptions', () => {
  it('puts All first, then the picked garage’s mechanics, then the rest, each by name', () => {
    const options = mechanicFilterOptions(mechanics, marikina);
    expect(options.map((o) => o.label)).toEqual(['All', 'Arnel Bautista', 'Rommel Cruz', 'Dennis Aquino', 'Ramon Villanueva']);
    expect(options[0]).toEqual({ value: ALL_MECHANICS, label: 'All' });
    expect(options.map((o) => o.group)).toEqual([undefined, 'Marikina garage', 'Marikina garage', 'Other garages', 'Other garages']);
  });

  it('is one plain list by name with no garage picked, and hides nobody', () => {
    const options = mechanicFilterOptions(mechanics, undefined);
    expect(options.map((o) => o.label)).toEqual(['All', 'Arnel Bautista', 'Dennis Aquino', 'Ramon Villanueva', 'Rommel Cruz']);
    expect(options.every((o) => o.group === undefined)).toBe(true);
  });

  it('shows the email under the name and lets the search match it', () => {
    const rommel = mechanicFilterOptions(mechanics, undefined).find((o) => o.value === 'm2');
    expect(rommel).toMatchObject({ subtitle: 'rommel.cruz@welinc.com', keywords: ['rommel.cruz@welinc.com'] });
  });
});

describe('matchMechanicOptions (phone sheet search)', () => {
  const options = mechanicFilterOptions(mechanics, marikina);
  it('matches name or email, ignoring case and spacing, and always keeps All', () => {
    expect(matchMechanicOptions(options, '  RA ').map((o) => o.label)).toEqual(['All', 'Ramon Villanueva']);
    expect(matchMechanicOptions(options, 'arnel@').map((o) => o.label)).toEqual(['All', 'Arnel Bautista']);
    expect(matchMechanicOptions(options, 'zzz').map((o) => o.label)).toEqual(['All']);
    expect(matchMechanicOptions(options, '')).toHaveLength(options.length);
  });
});

describe('RepairListFilters Mechanic filter (desktop)', () => {
  const render = (mechanicId: string) =>
    renderToStaticMarkup(
      createElement(RepairListFilters, {
        value: { status: 'all', mechanicId, overdue: false } as never,
        searchText: '',
        mechanics: mechanicFilterOptions(mechanics, marikina),
        onSearchTextChange: () => {},
        onChange: () => {},
        sort: { value: 'due', options: [{ value: 'due', label: 'Due first' }] },
        onSortChange: () => {},
        overdueCount: null,
        onClear: () => {},
      }),
    );

  it('is a searchable combobox that names itself, not a plain select', () => {
    const html = render('m2');
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-label="Mechanic: Rommel Cruz"');
    expect(html.replace(/<!-- -->/g, "")).toMatch(/text-muted-foreground[^>]*>Mechanic:</);
    expect(html).toContain('>Rommel Cruz<');
  });

  it('reads All when no mechanic is picked', () => {
    expect(render('all')).toContain('aria-label="Mechanic: All"');
  });
});
