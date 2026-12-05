import { describe, expect, it } from 'vitest';
import { firstSentence, libraryParams, readLibraryState, writeLibraryState } from './libraryFilters';

const SYSTEM = '3f2b8a52-0f2e-4a53-9d2c-6b7f1a2c9e10';

describe('library URL state', () => {
  it('round trips an editor view and leaves defaults out', () => {
    const url = new URLSearchParams(`system=${SYSTEM}&view=drafts&sort=name&page=2`);
    const { filters, page } = readLibraryState(url, true);
    expect(writeLibraryState(filters, page).toString()).toBe(url.toString());
    expect(libraryParams(filters, page)).toMatchObject({ categoryId: SYSTEM, status: 'DRAFT', sort: 'name', page: 2 });
    expect(libraryParams(filters, page)).not.toHaveProperty('q');
    expect(writeLibraryState(readLibraryState(new URLSearchParams(), true).filters, 1).toString()).toBe('');
  });

  it('keeps a mechanic on Active guides whatever the URL says', () => {
    const { filters } = readLibraryState(new URLSearchParams('view=inactive&sort=name&system=nope'), false);
    expect(filters).toEqual({ q: '', system: 'all', view: 'active', sort: 'used', model: 'all' });
  });

  it('starts a search on Best match and keeps defaults out of the URL', () => {
    const { filters } = readLibraryState(new URLSearchParams('q=preno'), true);
    expect(filters.sort).toBe('best');
    expect(writeLibraryState(filters, 1).toString()).toBe('q=preno');
    expect(readLibraryState(new URLSearchParams('sort=best'), true).filters.sort).toBe('used');
  });

  it('cuts the symptoms to one sentence', () => {
    expect(firstSentence('Pedal sinks 1.5 cm. Nothing wet.')).toBe('Pedal sinks 1.5 cm.');
    expect(firstSentence('No stop here\nsecond line')).toBe('No stop here');
  });
});
