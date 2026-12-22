import { describe, expect, it } from 'vitest';
import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { byGarage, mechanicDescription, mechanicEmail, mechanicLabel, nameKey, OTHER_GARAGES, ownGarageOnly, sortMechanics } from './mechanicOrder';

const m = (name: string, openCount: number, busy = false): MechanicOption => ({
  id: name,
  name,
  isAvailable: openCount === 0,
  openCount,
  busy,
});

describe('sortMechanics', () => {
  it('puts the fewest open tickets first, then by name', () => {
    const out = sortMechanics([m('Zed', 0), m('Ben', 2, true), m('Ana', 2), m('Cy', 0)]);
    expect(out.map((x) => x.name)).toEqual(['Cy', 'Zed', 'Ana', 'Ben']);
  });

  it('does not change the list it is given', () => {
    const input = [m('B', 1), m('A', 0)];
    sortMechanics(input);
    expect(input[0].name).toBe('B');
  });
});

describe('nameKey', () => {
  it('ignores case, outer spaces and repeated spaces', () => {
    expect(nameKey('  Juan   dela Cruz ')).toBe('juan dela cruz');
    expect(nameKey('JUAN DELA CRUZ')).toBe(nameKey('Juan dela Cruz'));
  });
});

describe('mechanicDescription', () => {
  it('is the open count', () => {
    expect(mechanicDescription({ openCount: 2 })).toBe('2 open');
    expect(mechanicDescription({ openCount: 0 })).toBe('0 open');
  });

  it('shows no count to a caller who may not see loads', () => {
    expect(mechanicDescription({ openCount: null })).toBe('');
  });
});

describe('mechanicEmail (QA)', () => {
  it('shows the email under the name and lets the search find it', () => {
    expect(mechanicEmail({ email: 'juan.a@example.com' })).toEqual({ subtitle: 'juan.a@example.com', keywords: ['juan.a@example.com'] });
  });

  it('adds nothing with no email on file', () => {
    expect(mechanicEmail({ email: null })).toEqual({});
    expect(mechanicEmail({})).toEqual({});
  });
});

describe('mechanicLabel (spec 0046, AC-15)', () => {
  const marikina = { id: 'g-1', name: 'Marikina' };
  const pulilan = { id: 'g-2', name: 'Pulilan' };

  it('appends ", from {garage}" when homeGarage differs from the ticket garage', () => {
    expect(mechanicLabel({ name: 'Juan dela Cruz', homeGarage: pulilan }, marikina)).toBe('Juan dela Cruz, from Pulilan');
    expect(mechanicLabel({ name: 'Juan dela Cruz', garage: pulilan }, 'Marikina')).toBe('Juan dela Cruz, from Pulilan');
  });

  it('omits the label when home garage matches the ticket garage', () => {
    expect(mechanicLabel({ name: 'Juan dela Cruz', homeGarage: marikina }, marikina)).toBe('Juan dela Cruz');
    expect(mechanicLabel({ name: 'Juan dela Cruz', garage: marikina }, 'Marikina')).toBe('Juan dela Cruz');
  });

  it('omits the label when home garage or ticket garage is missing', () => {
    expect(mechanicLabel({ name: 'Juan dela Cruz', homeGarage: null }, marikina)).toBe('Juan dela Cruz');
    expect(mechanicLabel({ name: 'Juan dela Cruz' }, marikina)).toBe('Juan dela Cruz');
    expect(mechanicLabel({ name: 'Juan dela Cruz', homeGarage: pulilan }, undefined)).toBe('Juan dela Cruz');
    expect(mechanicLabel({ name: 'Juan dela Cruz', homeGarage: pulilan }, '')).toBe('Juan dela Cruz');
  });
});

describe('byGarage (spec 0046, AC-15)', () => {
  const person = (name: string, garage?: string | null, openCount = 1) => ({
    name,
    openCount,
    email: null,
    garage: garage ? { id: `id-${garage}`, name: garage } : garage === null ? null : undefined,
  });

  it('lists matching garage mechanics first, then the others, each group alphabetical, with from labels', () => {
    const list = [
      person('Zed', 'Marikina', 0),
      person('Dan', 'Quezon City', 0),
      person('Cy', null, 5),
      person('Ana', 'Marikina', 3),
      person('Juan dela Cruz', 'Pulilan', 1),
    ];
    expect(byGarage(list, { id: 'id-Marikina', name: 'Marikina' }).map((r) => [r.label, r.group, r.description])).toEqual([
      ['Ana', 'Marikina garage', '3 open'],
      ['Zed', 'Marikina garage', '0 open'],
      ['Cy', OTHER_GARAGES, '5 open'],
      ['Dan, from Quezon City', OTHER_GARAGES, '0 open'],
      ['Juan dela Cruz, from Pulilan', OTHER_GARAGES, '1 open'],
    ]);
  });

  it('sorts alphabetically with no group or from label when no ticket garage is chosen', () => {
    const list = [person('Zed', 'Pulilan'), person('Ana', null), person('Ben', 'Marikina')];
    expect(byGarage(list, undefined).map((r) => [r.label, r.group])).toEqual([
      ['Ana', undefined],
      ['Ben', undefined],
      ['Zed', undefined],
    ]);
  });

  it('adds from labels without group headers when nobody in the list matches the ticket garage', () => {
    const list = [person('Ben', 'Pulilan'), person('Ana', null)];
    expect(byGarage(list, 'Marikina').map((r) => [r.label, r.group])).toEqual([
      ['Ana', undefined],
      ['Ben, from Pulilan', undefined],
    ]);
  });
});

describe('ownGarageOnly (spec 0046, AC-15)', () => {
  const person = (name: string, garage: string | null) => ({ name, garage: garage ? { id: `id-${garage}`, name: garage } : null });
  const list = [person('Ana', 'Marikina'), person('Cy', null), person('Dan', 'Quezon City')];

  it('keeps only the ticket garage until someone searches', () => {
    expect(ownGarageOnly(list, { id: 'id-Marikina', name: 'Marikina' }).map((m) => m.name)).toEqual(['Ana']);
  });

  it('keeps everyone when the ticket garage is not known', () => {
    expect(ownGarageOnly(list, undefined)).toHaveLength(3);
  });
});
