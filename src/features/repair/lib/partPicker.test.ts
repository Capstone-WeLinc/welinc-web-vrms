import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PartNameInput } from '../components/PartNameInput';
import { matchingParts, notInPartsList, typedPart, type PartName } from './partPicker';

// Spec 0051, AC-13: the part name field over the Parts list.

const LIST = [
  { id: 'p1', name: 'Front brake pad set' },
  { id: 'p2', name: 'Brake fluid' },
  { id: 'p3', name: 'Fan belt' },
];

describe('the part picker', () => {
  it('filters by every typed word, names that start with the text first', () => {
    expect(matchingParts(LIST, 'brake').map((o) => o.id)).toEqual(['p2', 'p1']);
    expect(matchingParts(LIST, 'pad front').map((o) => o.id)).toEqual(['p1']);
    expect(matchingParts(LIST, '')).toHaveLength(3);
  });

  it('links only an exact name, and drops the old link when the name changes', () => {
    expect(typedPart(LIST, ' fan BELT ')).toEqual({ text: ' fan BELT ', partId: 'p3' });
    expect(typedPart(LIST, 'Fan belt, long')).toEqual({ text: 'Fan belt, long', partId: undefined });
    expect(typedPart(null, 'Fan belt').partId).toBeUndefined();
  });

  it('says "Not in the parts list" only for typed text a loaded, filled list does not hold', () => {
    expect(notInPartsList(LIST, { text: 'Horn' })).toBe(true);
    const quiet: [typeof LIST | null, PartName][] = [
      [LIST, { text: 'fan belt ' }],
      [LIST, { text: ' ' }],
      // A value retired since is not among the options, but the line is still linked
      [LIST, { text: 'Old part', partId: 'gone' }],
      [null, { text: 'Horn' }],
      [[], { text: 'Horn' }],
    ];
    for (const [list, value] of quiet) expect(notInPartsList(list, value)).toBe(false);
  });

  it('renders the note tied to the field', () => {
    const html = (text: string) =>
      renderToStaticMarkup(createElement(PartNameInput, { value: { text }, parts: LIST, onValueChange: () => {}, 'aria-label': 'Part 1 name' }));
    expect(html('Horn')).toMatch(/aria-describedby="([^"]+)".*<p id="\1"[^>]*>Not in the parts list/);
    expect(html('Fan belt')).not.toContain('Not in the parts list');
  });
});
