import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SummaryTile } from '@/lib/api/reportsApi';
import { FilterChips } from '../components/FilterChips';
import { FilterFields } from '../components/ReportFilters';
import { useChoices } from '../hooks/useChoices';
import { parseQuery } from './reportQuery';
import { captionText, detailText, drilledHeadline, drilledTotal, drillOf, FILTER_LABELS, splitFilters, splitTiles, tileText, YES_NO_OPTIONS } from './reportView';

const tile = (id: string, label: string, type: SummaryTile['type'], value: number | null): SummaryTile => ({ id, label, type, value });

const completed = [
  tile('closed', 'Repairs closed', 'int', 42),
  tile('onTimePercent', 'On time', 'percent', 86),
  tile('late', 'Late', 'int', 6),
  tile('avgTurnaround', 'Average turnaround days', 'decimal', 1.6),
  tile('totalCost', 'Total cost', 'peso', 100000),
];

describe('splitTiles', () => {
  it('picks the headline and caption by id, whatever order the server sends', () => {
    const h = splitTiles('completed-repairs', completed)!;
    expect(h.head.id).toBe('onTimePercent');
    expect(h.caption.map((t) => t.id)).toEqual(['closed', 'late']);
    expect(h.details.map((t) => t.id)).toEqual(['avgTurnaround', 'totalCost']);
  });
  it('falls back to the first tile when the headline is hidden', () => {
    const h = splitTiles('repair-costs', [tile('tickets', 'Tickets closed', 'int', 12)])!;
    expect(h.head.id).toBe('tickets');
    expect(h.caption).toEqual([]);
  });
  it('is null with no tiles', () => {
    expect(splitTiles('repair-costs', [])).toBeNull();
  });
});

describe('text', () => {
  it('reads a percent as value plus label', () => {
    expect(tileText(completed[1])).toEqual({ figure: '86%', label: 'closed on time' });
  });
  it('words the closed count as "36 of 42" beside an on time headline', () => {
    expect(captionText('completed-repairs', completed[0], completed)).toBe('36 of 42');
    expect(captionText('completed-repairs', completed[2], completed)).toBe('6 late');
  });
});

describe('the on time counts', () => {
  const tile = (id: string, value: number | null, extra = {}) => ({ id, label: id, type: 'int' as const, value, ...extra });

  it('uses the ratio the server sends, which leaves out undated repairs', () => {
    const tiles = [tile('onTimePercent', 90, { ratio: { count: 36, of: 40 } }), tile('closed', 42), tile('late', 4)];
    expect(captionText('completed-repairs', tiles[1], tiles)).toBe('36 of 40');
    expect(detailText({ ...tiles[0], type: 'percent' })).toBe('90% (36 of 40)');
    expect(splitTiles('completed-repairs', tiles)?.details.map((t) => t.id)).toEqual(['closed']);
  });

  it('shows no fraction when nothing had a due date', () => {
    const tiles = [tile('onTimePercent', null), { ...tile('closed', 2), label: 'Repairs closed' }, tile('late', 0)];
    expect(captionText('completed-repairs', tiles[1], tiles)).toBe('2 repairs closed');
  });

  it('links only a drill whose filter the page knows', () => {
    expect(drillOf(tile('late', 4, { drill: { filter: 'dueResult', value: 'LATE' } }))).toEqual({ filter: 'dueResult', values: ['LATE'] });
    expect(drillOf(tile('late', 4, { drill: { filter: 'somethingNew', value: 'x' } }))).toBeNull();
    expect(drillOf(tile('late', 4))).toBeNull();
  });
});

describe('splitFilters', () => {
  it('shows the first five and folds the rest', () => {
    const r = splitFilters(['period', 'dateBy', 'garageId', 'status', 'priority', 'vehicleId', 'mechanicId', 'categoryId', 'sourcing', 'shopId', 'verifiedBy', 'dueResult']);
    expect(r.panel).toHaveLength(5);
    expect(r.panel[0]).toBe('period');
    expect(r.more.length).toBe(7);
  });
  it('has no More filters for a short list', () => {
    expect(splitFilters(['period', 'garageId', 'mechanicId']).more).toEqual([]);
  });
  it('places repeatRepair (Comeback) and fixedFirstTime last under More filters with Yes/No choices', () => {
    const supported = ['period', 'garageId', 'mechanicId', 'dueResult', 'vehicleId', 'categoryId', 'sourcing', 'verifiedBy', 'repeatRepair', 'fixedFirstTime'];
    const r = splitFilters(supported);
    expect(r.panel).toEqual(['period', 'garageId', 'mechanicId', 'dueResult', 'vehicleId']);
    expect(r.more).toEqual(['categoryId', 'sourcing', 'verifiedBy', 'repeatRepair', 'fixedFirstTime']);
    expect(FILTER_LABELS.repeatRepair).toBe('Comeback');
    expect(FILTER_LABELS.fixedFirstTime).toBe('Fixed first time');
    expect(YES_NO_OPTIONS).toEqual([
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No' },
    ]);

    function Probe({ search }: { search: string }) {
      const query = parseQuery(new URLSearchParams(search));
      const choices = useChoices({ reportKey: 'completed-repairs', filters: [], snapshot: false });
      return createElement(
        'div',
        null,
        createElement(FilterFields, { filters: supported, query, onChange: () => {}, choices }),
        createElement(FilterChips, { query, snapshot: false, choices, onChange: () => {} }),
      );
    }

    const html = renderToStaticMarkup(createElement(Probe, { search: 'repeatRepair=yes&fixedFirstTime=no' }));
    expect(html).toContain('Comeback: Yes');
    expect(html).toContain('Fixed first time: No');
  });
});

describe('the drilled headline', () => {
  const tiles = [tile('onTimePercent', 'On time', 'percent', 0), tile('closed', 'Repairs closed', 'int', 20), { ...tile('late', 'Late', 'int', 20), drill: { filter: 'dueResult', value: 'LATE' } }];

  it('reads the late count while only Late is picked', () => {
    expect(drilledHeadline('completed-repairs', tiles, { dueResult: ['LATE'] })).toEqual({ filter: 'dueResult', figure: '20', label: 'closed late' });
    expect(drilledHeadline('completed-repairs', tiles, {})).toBeNull();
    expect(drilledHeadline('completed-repairs', tiles, { dueResult: ['ON_TIME', 'LATE'] })).toBeNull();
    expect(drilledHeadline('repair-costs', tiles, { dueResult: ['LATE'] })).toBeNull();
  });

  it('matches a two value drill in any order', () => {
    const overdue = [{ ...tile('criticalOrHigh', 'Critical or High', 'int', 5), drill: { filter: 'priority', value: 'CRITICAL,HIGH' } }];
    expect(drilledHeadline('overdue-tickets', overdue, { priority: ['HIGH', 'CRITICAL'] })?.figure).toBe('5');
  });

  it('counts the whole from the report without the filter', () => {
    const all = [tile('closed', 'Repairs closed', 'int', 27)];
    expect(drilledTotal('completed-repairs', all, 'Nov 2026')).toEqual({ text: 'of 27 closed in Nov 2026', count: '27' });
    expect(drilledTotal('completed-repairs', all, '')?.text).toBe('of 27 closed');
    expect(drilledTotal('completed-repairs', [], '')).toBeNull();
  });
});
