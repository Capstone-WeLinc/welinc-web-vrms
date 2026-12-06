import { describe, expect, it } from 'vitest';
import { coveredByModel } from './appliesTo';
import { splitModel } from './entryFormSchema';

describe('applies to', () => {
  it('cuts the typed make and model back out of the label', () => {
    expect(splitModel({ key: 'isuzu|elf nkr', label: 'Isuzu Elf NKR' })).toEqual({ make: 'Isuzu', model: 'Elf NKR' });
    expect(splitModel({ key: '|canter', label: 'Canter' })).toEqual({ model: 'Canter' });
  });

  it('notes a pinned truck its model already covers', () => {
    expect(coveredByModel([{ label: 'Isuzu Elf NKR' }], [{ plate: 'ABC 1234', model: 'Isuzu Elf NKR' }, { plate: 'DEF 5678', model: 'Fuso Canter' }])).toEqual([
      { plate: 'ABC 1234', model: 'Isuzu Elf NKR' },
    ]);
  });
});
