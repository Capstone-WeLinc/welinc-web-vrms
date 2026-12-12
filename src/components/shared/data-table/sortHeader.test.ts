import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ticketColumns } from '../../../features/repair/lib/ticketColumns';
import { ticket } from '../../../test/ticketFixture';
import { DataTable } from './DataTable';
import type { TableSort } from './types';

const render = (sort: Omit<TableSort, 'onSort'>) =>
  renderToStaticMarkup(
    createElement(
      TooltipProvider,
      null,
      createElement(DataTable<ReturnType<typeof ticket>>, {
        columns: ticketColumns({ view: 'open', now: 0, seesAll: true, showGarage: false }),
        rows: [ticket()],
        getRowId: (row) => row.id,
        state: 'ready',
        label: 'Open repair tickets',
        empty: { title: 'No tickets' },
        sort: { ...sort, onSort: () => {} },
      }),
    ),
  );
const th = (html: string, name: string) => html.match(new RegExp(`<th[^>]*>(?:(?!</th>).)*${name}(?:(?!</th>).)*</th>`))?.[0] ?? '';

// covers: Samuel's list feedback (Dec 2026), sortable headers show they sort
describe('sort headers on the repair list', () => {
  it('gives each sortable column a quiet up/down chevron, and the active one an arrow with aria-sort', () => {
    const html = render({ key: 'due', dir: 'asc' });
    expect(th(html, 'Priority')).toContain('data-sort-icon="idle"');
    expect(th(html, 'Priority')).not.toContain('aria-sort');
    expect(th(html, 'Due')).toContain('aria-sort="ascending"');
    expect(th(html, 'Due')).toContain('data-sort-icon="active"');
    expect(th(html, 'Due')).toContain('lucide-arrow-up');
  });

  it('points the arrow down for a descending sort', () => {
    const html = render({ key: 'priority', dir: 'desc' });
    expect(th(html, 'Priority')).toContain('aria-sort="descending"');
    expect(th(html, 'Priority')).toContain('lucide-arrow-down');
    expect(th(html, 'Due')).toContain('data-sort-icon="idle"');
  });

  it('leaves columns that do not sort without an icon', () => {
    const html = render({ key: 'due', dir: 'asc' });
    for (const name of ['Issue', 'Truck', 'Mechanic', 'Status']) expect(th(html, name)).not.toContain('data-sort-icon');
  });
});
