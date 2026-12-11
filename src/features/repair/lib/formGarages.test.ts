import { describe, expect, it } from 'vitest';
import { allowedFormGarages } from './formGarages';

const marikina = { id: 'g-1', name: 'Marikina' };
const pulilan = { id: 'g-2', name: 'Pulilan' };
const qc = { id: 'g-3', name: 'Quezon City' };
const all = [marikina, pulilan, qc];

describe('allowedFormGarages (spec 0046, AC-19)', () => {
  it('returns null while the server garage list is still loading', () => {
    expect(allowedFormGarages(null, { all: false, items: [marikina] }, true)).toBeNull();
  });

  it('keeps every active garage for an Admin or before garages.all has synced', () => {
    expect(allowedFormGarages(all, { all: true, items: all }, true)).toEqual(all);
    expect(allowedFormGarages(all, undefined, true)).toEqual(all);
  });

  it('narrows choices to me.garages for a limited person', () => {
    expect(allowedFormGarages(all, { all: false, items: [pulilan] }, true)).toEqual([pulilan]);
    expect(allowedFormGarages(all, { all: false, items: [] }, true)).toEqual([]);
  });

  it('leaves choices unchanged for a caller without ticket.view_all', () => {
    expect(allowedFormGarages(all, { all: false, items: [] }, false)).toEqual(all);
  });
});
