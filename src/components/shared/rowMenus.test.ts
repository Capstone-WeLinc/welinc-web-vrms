import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DataTable } from './data-table/DataTable';
import { hasRowMenu, type Column, type RowAction } from './data-table/types';
import { MoreMenu } from './MoreMenu';

// covers: QA Dec 2026 (Samuel): a ⋮ menu never opens empty, and a row with nothing to do shows no ⋮
describe('hasRowMenu', () => {
  it('is false with no actions', () => {
    expect(hasRowMenu([])).toBe(false);
  });

  it('is false when every action is disabled with no reason', () => {
    expect(hasRowMenu([{ label: 'Edit', disabled: true }])).toBe(false);
  });

  it('is true when a disabled action says why', () => {
    expect(hasRowMenu([{ label: 'Edit', disabled: true, hint: 'Locked by Ana' }])).toBe(true);
  });

  it('is true with one action that can be picked', () => {
    expect(hasRowMenu([{ label: 'Edit', disabled: true }, { label: 'Open', href: '/x' }])).toBe(true);
  });
});

describe('MoreMenu', () => {
  it('draws the ⋮ when an item shows', () => {
    const html = renderToStaticMarkup(
      createElement(TooltipProvider, null, createElement(MoreMenu, { label: 'More actions for A', children: createElement(DropdownMenuItem, null, 'Edit') })),
    );
    expect(html).toContain('aria-label="More actions for A"');
  });

  it('draws nothing when every item is hidden', () => {
    const hidden = false as boolean;
    const html = renderToStaticMarkup(
      createElement(
        TooltipProvider,
        null,
        createElement(MoreMenu, { label: 'More actions for A', children: [hidden && createElement(DropdownMenuItem, null, 'Edit'), null] }),
      ),
    );
    expect(html).toBe('');
  });
});

type Row = { id: string; name: string };
const columns: Column<Row>[] = [{ id: 'name', header: 'Name', cell: (r) => r.name }];

describe('DataTable row menu', () => {
  const render = (rowActions: (row: Row) => RowAction[]) =>
    renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(DataTable<Row>, {
          columns,
          rows: [
            { id: 'a', name: 'Ana' },
            { id: 'b', name: 'Ben' },
          ],
          getRowId: (r) => r.id,
          state: 'ready',
          empty: { title: 'Nothing' },
          rowActions,
          rowActionsLabel: (r) => `Actions for ${r.name}`,
        }),
      ),
    );

  it('shows the ⋮ only on rows with something to do, and keeps the actions cell on the others', () => {
    const html = render((row) => (row.id === 'a' ? [{ label: 'Edit', onSelect: () => {} }] : []));
    expect(html).toContain('aria-label="Actions for Ana"');
    expect(html).not.toContain('aria-label="Actions for Ben"');
    // The header cell and one cell per row stay, so the column width holds
    expect(html.match(/sticky right-0/g)).toHaveLength(3);
  });

  it('shows no ⋮ on a row whose only action is disabled with no reason', () => {
    const html = render(() => [{ label: 'Edit', disabled: true }]);
    expect(html).not.toContain('aria-label="Actions for');
  });
});
