import { describe, expect, it } from 'vitest';
import type { EntryOption } from '../../../lib/api/knowledgeApi';
import { knownFixOptions, OTHER_SYSTEMS } from './knownFixOptions';

const entry = (id: string, categoryId: string, categoryName: string) =>
  ({ id, name: id, categoryId, categoryName, seenCount: 2, symptoms: 's' }) as EntryOption;
const entries = [entry('pads', 'b', 'Brakes'), entry('leak', 'e', 'Engine'), entry('drum', 'b', 'Brakes')];

describe('knownFixOptions', () => {
  it('puts the chosen system first and keeps every other fix below it', () => {
    const rows = knownFixOptions(entries, 'e');
    expect(rows.map((r) => [r.value, r.group])).toEqual([
      ['leak', 'Engine'],
      ['pads', OTHER_SYSTEMS],
      ['drum', OTHER_SYSTEMS],
    ]);
    expect(rows[1].description).toBe('Brakes, seen 2×');
  });

  it('groups by system, in the order given, with no system chosen', () => {
    expect(knownFixOptions(entries, '').map((r) => r.group)).toEqual(['Brakes', 'Engine', 'Brakes']);
  });

  it('still names the others when the chosen system has no fix', () => {
    expect(knownFixOptions(entries, 'x').every((r) => r.group === OTHER_SYSTEMS)).toBe(true);
  });
});
