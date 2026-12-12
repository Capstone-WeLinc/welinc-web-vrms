import { describe, expect, it } from 'vitest';
import { buildDrillHref } from '@/features/analytics/lib/numbers';
import { addressFromSaved, differsFromSaved, scheduleFilters, columnOrder, sameQuery, savedBody, shownAfterMove, activeCount, chooseColumns, clearFilters, nextSort, parseQuery, setFilter, toExportQuery, toParams, toRequest, toggleColumn } from './reportQuery';

const parse = (s: string) => parseQuery(new URLSearchParams(s));

describe('parseQuery and toParams', () => {
  it('defaults to this month and keeps the plain address plain', () => {
    const q = parse('');
    expect(q.period).toBe('this_month');
    expect(toParams(q).toString()).toBe('');
  });
  it('round trips filters, columns, sort and page', () => {
    const s = 'period=last_month&garageId=a%2Cb&priority=HIGH&cols=plate%2Cstatus&sort=plate&dir=desc&page=3';
    expect(toParams(parse(s)).toString()).toBe(s);
  });
  it('treats from or to alone as custom', () => {
    expect(parse('from=2026-11-01&to=2026-12-01').period).toBe('custom');
  });
  it('drops junk: bad page, bad dir, too many columns', () => {
    const q = parse(`page=0&dir=up&cols=${Array.from({ length: 50 }, (_, i) => `c${i}`).join(',')}`);
    expect(q.page).toBe(1);
    expect(q.dir).toBeNull();
    expect(q.cols).toHaveLength(40);
  });
  it('leaves the period out for snapshot reports', () => {
    const q = parse('period=last_month');
    expect(toParams(q, { snapshot: true }).has('period')).toBe(false);
    expect(toRequest(q, { snapshot: true }).period).toBeUndefined();
  });
});

describe('requests', () => {
  it('sends the period and the page size', () => {
    const r = toRequest(parse('page=2'));
    expect(r).toMatchObject({ period: 'this_month', limit: '50', page: '2' });
  });
  it('exports the whole result without paging', () => {
    expect(toExportQuery(parse('page=4&priority=HIGH'))).toBe('priority=HIGH&period=this_month');
  });
});

describe('changes', () => {
  it('goes back to page 1 on a filter change', () => {
    const q = setFilter(parse('page=3'), 'priority', ['HIGH']);
    expect(q.page).toBe(1);
    expect(setFilter(q, 'priority', []).filters.priority).toBeUndefined();
  });
  it('counts filters and the period when it is not the default', () => {
    expect(activeCount(parse(''))).toBe(0);
    expect(activeCount(parse('period=today&priority=HIGH&garageId=a'))).toBe(3);
    expect(activeCount(parse('period=today'), { snapshot: true })).toBe(0);
  });
  it('clears filters and the period', () => {
    const q = clearFilters(parse('period=today&priority=HIGH&sort=plate'));
    expect(activeCount(q)).toBe(0);
    expect(q.sort).toBe('plate');
  });
});

describe('nextSort', () => {
  const def = { key: 'due', dir: 'asc' as const };
  it('cycles ascending, descending, default', () => {
    let q = nextSort(parse(''), 'plate', def);
    expect([q.sort, q.dir]).toEqual(['plate', 'asc']);
    q = nextSort(q, 'plate', def);
    expect([q.sort, q.dir]).toEqual(['plate', 'desc']);
    q = nextSort(q, 'plate', def);
    expect([q.sort, q.dir]).toEqual([null, null]);
  });
  it('flips the default column from its own direction', () => {
    expect(nextSort(parse(''), 'due', def).dir).toBe('desc');
  });
});

describe('columns', () => {
  const all = ['a', 'b', 'c', 'd'];
  it('keeps at least one column', () => {
    expect(toggleColumn(['a'], 'a', all)).toEqual(['a']);
  });
  it('puts a turned on column in its natural place', () => {
    expect(toggleColumn(['a', 'c'], 'b', all)).toEqual(['a', 'b', 'c']);
  });
  it('the default choice leaves the address clean', () => {
    expect(chooseColumns(['a', 'b'], ['a', 'b'])).toBeNull();
    expect(chooseColumns(['b', 'a'], ['a', 'b'])).toEqual(['b', 'a']);
  });
});

describe('column order', () => {
  it('lists shown columns first, then the hidden ones', () => {
    expect(columnOrder(['a', 'b', 'c', 'd'], ['c', 'a'])).toEqual(['c', 'a', 'b', 'd']);
  });
  it('ignores shown ids the report does not know', () => {
    expect(columnOrder(['a', 'b'], ['x', 'b'])).toEqual(['b', 'a']);
  });
  it('keeps only the checked ones after a move', () => {
    expect(shownAfterMove(['b', 'a', 'c', 'd'], ['a', 'c', 'b'])).toEqual(['b', 'a', 'c']);
  });
});

describe('saved reports', () => {
  it('keeps a preset period relative and leaves paging out', () => {
    const body = savedBody(parse('priority=HIGH&page=3'), ['plate', 'status'], { key: 'plate', dir: 'asc' });
    expect(body).toEqual({ filters: { priority: 'HIGH', period: 'this_month' }, columns: ['plate', 'status'], sort: { column: 'plate', dir: 'asc' } });
  });
  it('has no period for a snapshot', () => {
    expect(savedBody(parse('period=today'), ['plate'], { key: 'plate', dir: 'asc' }, { snapshot: true }).filters).toEqual({});
  });
  it('opens as an address and reads back the same', () => {
    const q = parse('period=last_month&priority=HIGH&cols=plate,status&sort=plate&dir=desc');
    const body = savedBody(q, ['plate', 'status'], { key: 'plate', dir: 'desc' });
    const address = addressFromSaved({ id: 'abc', ...body });
    expect(address.get('saved')).toBe('abc');
    expect(sameQuery(parseQuery(address), q)).toBe(true);
  });
});

describe('scheduleFilters', () => {
  it('drops the period and keeps the rest', () => {
    expect(scheduleFilters({ period: 'custom', from: '2026-11-01', to: '2026-12-01', garageId: 'a', priority: 'HIGH' })).toEqual({ garageId: 'a', priority: 'HIGH' });
  });
});

describe('Completed repairs outcome filters and Analytics drill links (spec 0043, AC-13 & AC-14)', () => {
  it('carries repeatRepair and fixedFirstTime across screen, export, saved reports, and schedules', () => {
    const q = parse('period=last_month&repeatRepair=yes&fixedFirstTime=no&cols=ticketId,plate&sort=closedAt&dir=desc');
    expect(q.filters.repeatRepair).toEqual(['yes']);
    expect(q.filters.fixedFirstTime).toEqual(['no']);
    expect(toRequest(q)).toMatchObject({
      period: 'last_month',
      repeatRepair: 'yes',
      fixedFirstTime: 'no',
      limit: '50',
    });
    expect(toExportQuery(q)).toBe('period=last_month&repeatRepair=yes&fixedFirstTime=no&cols=ticketId%2Cplate&sort=closedAt&dir=desc');

    const saved = savedBody(q, ['ticketId', 'plate'], { key: 'closedAt', dir: 'desc' });
    expect(saved.filters).toEqual({
      period: 'last_month',
      repeatRepair: 'yes',
      fixedFirstTime: 'no',
    });
    expect(sameQuery(parseQuery(addressFromSaved({ id: 's1', ...saved })), q)).toBe(true);
    expect(scheduleFilters(saved.filters)).toEqual({
      repeatRepair: 'yes',
      fixedFirstTime: 'no',
    });
  });

  it('opens every Analytics "See these repairs" drill link with matching dates and filters', () => {
    const period = { from: '2026-06-01', to: '2026-12-01' };
    const filters = { garageId: 'g-1', categoryId: 'c-2' };

    const drillRequest = (href: string | null) => {
      expect(href).not.toBeNull();
      const [path, search = ''] = href!.split('?');
      return { path, req: toRequest(parseQuery(new URLSearchParams(search))) };
    };

    expect(drillRequest(buildDrillHref('closed', period, filters))).toEqual({
      path: '/reports/completed-repairs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', limit: '50' },
    });
    expect(drillRequest(buildDrillHref('days', period, filters))).toEqual({
      path: '/reports/completed-repairs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', sort: 'turnaroundDays', dir: 'desc', limit: '50' },
    });
    expect(drillRequest(buildDrillHref('ontime', period, filters))).toEqual({
      path: '/reports/completed-repairs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', dueResult: 'LATE', limit: '50' },
    });
    expect(drillRequest(buildDrillHref('repeat', period, filters))).toEqual({
      path: '/reports/completed-repairs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', repeatRepair: 'yes', limit: '50' },
    });
    expect(drillRequest(buildDrillHref('first', period, filters))).toEqual({
      path: '/reports/completed-repairs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', fixedFirstTime: 'no', limit: '50' },
    });
    expect(drillRequest(buildDrillHref('spend', period, filters))).toEqual({
      path: '/reports/repair-costs',
      req: { period: 'custom', from: '2026-06-01', to: '2026-12-01', garageId: 'g-1', categoryId: 'c-2', group: 'month', limit: '50' },
    });
  });
});

describe('differsFromSaved', () => {
  const info = {
    key: 'overdue',
    columns: [
      { id: 'ticket', default: true, sortable: true },
      { id: 'plate', default: true, sortable: true },
      { id: 'cost', default: false, sortable: true },
    ],
    defaultSort: { key: 'ticket', dir: 'asc' as const },
  } as unknown as Parameters<typeof differsFromSaved>[2];
  const saved = { id: 's1', filters: { priority: 'CRITICAL,HIGH' }, columns: ['ticket', 'plate'], sort: { column: 'ticket', dir: 'asc' as const } };

  it('is false right after opening a saved report with the default sort and columns', () => {
    expect(differsFromSaved(parseQuery(addressFromSaved(saved)), saved, info)).toBe(false);
  });

  it('is true once a filter changes', () => {
    const query = parseQuery(addressFromSaved(saved));
    expect(differsFromSaved(setFilter(query, 'priority', ['CRITICAL']), saved, info)).toBe(true);
  });

  it('is true once the sort changes', () => {
    const query = parseQuery(addressFromSaved({ ...saved, sort: { column: 'plate', dir: 'desc' } }));
    expect(differsFromSaved(query, saved, info)).toBe(true);
  });
});
