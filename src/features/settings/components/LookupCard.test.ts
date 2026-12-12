import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LookupCard, LookupName } from './LookupCard';

describe('LookupCard', () => {
  type Row = { id: string };
  const all = Array.from({ length: 16 }, (_, i) => ({ id: `Row ${i + 1}` }));
  const card = (rows: Row[], over: { searching?: boolean; expanded?: boolean; state?: 'ready' | 'error' } = {}) =>
    renderToStaticMarkup(
      createElement(LookupCard<Row>, {
        id: 'corporation',
        title: 'Corporations',
        help: 'One line of help.',
        noun: 'corporation',
        onNew: () => undefined,
        load: { state: over.state ?? 'ready', data: all, errorMessage: 'Corporations didn’t load.', retry: () => undefined, refresh: () => Promise.resolve() },
        rows,
        searching: over.searching ?? false,
        expanded: over.expanded ?? false,
        onExpanded: () => undefined,
        columns: [{ id: 'name', header: 'Name', mobile: 'title', cell: (r: Row) => createElement(LookupName, { name: r.id }) }],
        getRowId: (r: Row) => r.id,
        empty: { title: 'No corporations yet.' },
      }),
    );

  it('starts a long list folded, with a button that opens it', () => {
    const html = card(all);
    expect(html).toContain('Row 8<');
    expect(html).not.toContain('Row 9<');
    expect(html).toContain('Show all 16');
    expect(html).toContain('aria-expanded="false"');
    expect(card(all, { expanded: true })).toContain('Row 16<');
  });
  it('leaves the page when a search matches nothing in it, but not when it failed to load', () => {
    expect(card([], { searching: true })).toBe('');
    expect(card([], { searching: true, state: 'error' })).toContain('Corporations didn’t load.');
    expect(card([])).toContain('No corporations yet.');
  });
});
