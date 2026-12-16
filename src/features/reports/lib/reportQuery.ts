import type { ReportInfo } from '@/lib/api/reportsApi';
import { DEFAULT_PERIOD, isPreset, type PeriodPreset } from './period';

// Spec 0041, AC-14 to AC-16: the address of /reports/:key and the request to the server are the
// same set of parameters. This file turns one into the other and nothing else.

export const MAX_COLUMNS = 40;
export const PAGE_SIZE = 50;

/** The multi value filters (comma separated in the address). */
export const LIST_FILTERS = ['garageId', 'status', 'priority', 'vehicleId', 'mechanicId', 'categoryId', 'model', 'sourcing', 'shopId', 'reasonId', 'verifiedBy', 'dueResult', 'repeatRepair', 'fixedFirstTime', 'decision'] as const;
export type ListFilter = (typeof LIST_FILTERS)[number];

export interface ReportQuery {
  period: PeriodPreset;
  from: string;
  to: string;
  filters: Partial<Record<ListFilter, string[]>>;
  dateBy: string | null;
  group: string | null;
  /** Shown column ids in order; null means the report's default columns */
  cols: string[] | null;
  sort: string | null;
  dir: 'asc' | 'desc' | null;
  page: number;
}

const csv = (value: string | null): string[] => (value ? value.split(',').map((v) => v.trim()).filter(Boolean) : []);

const positive = (value: string | null): number => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
};

export function parseQuery(params: URLSearchParams): ReportQuery {
  const custom = params.get('from') || params.get('to');
  const asked = params.get('period');
  const filters: ReportQuery['filters'] = {};
  for (const name of LIST_FILTERS) {
    // Spec 0051, AC-19: a model key is one value and may hold a comma
    const values = name === 'model' ? [params.get(name)?.trim().toLowerCase() ?? ''].filter(Boolean) : csv(params.get(name));
    if (values.length) filters[name] = values;
  }
  const cols = csv(params.get('cols')).slice(0, MAX_COLUMNS);
  const dir = params.get('dir');
  return {
    period: isPreset(asked) ? asked : custom ? 'custom' : DEFAULT_PERIOD,
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    filters,
    dateBy: params.get('dateBy'),
    group: params.get('group'),
    cols: cols.length ? cols : null,
    sort: params.get('sort'),
    dir: dir === 'asc' || dir === 'desc' ? dir : null,
    page: positive(params.get('page')),
  };
}

/**
 * The query as address parameters. Defaults stay out so a plain report has a plain address:
 * this month, the default columns, first page. `snapshot` reports carry no period.
 */
export function toParams(query: ReportQuery, options: { snapshot?: boolean } = {}): URLSearchParams {
  const out = new URLSearchParams();
  if (!options.snapshot) {
    if (query.period === 'custom') {
      if (query.from) out.set('from', query.from);
      if (query.to) out.set('to', query.to);
      out.set('period', 'custom');
    } else if (query.period !== DEFAULT_PERIOD) {
      out.set('period', query.period);
    }
  }
  for (const name of LIST_FILTERS) {
    const values = query.filters[name];
    if (values?.length) out.set(name, values.join(','));
  }
  if (query.dateBy) out.set('dateBy', query.dateBy);
  if (query.group) out.set('group', query.group);
  if (query.cols?.length) out.set('cols', query.cols.slice(0, MAX_COLUMNS).join(','));
  if (query.sort) {
    out.set('sort', query.sort);
    if (query.dir) out.set('dir', query.dir);
  }
  if (query.page > 1) out.set('page', String(query.page));
  return out;
}

/** The request to the server: the address parameters plus the page size. */
export function toRequest(query: ReportQuery, options: { snapshot?: boolean } = {}): Record<string, string> {
  const params = toParams(query, options);
  // The server defaults to this month; send it anyway so the screen and the file agree
  if (!options.snapshot && query.period !== 'custom') params.set('period', query.period);
  params.set('limit', String(PAGE_SIZE));
  return Object.fromEntries(params);
}

/** The same query without paging, for a file: the whole result, never one page. */
export function toExportQuery(query: ReportQuery, options: { snapshot?: boolean } = {}): string {
  const params = toParams({ ...query, page: 1 }, options);
  if (!options.snapshot && query.period !== 'custom') params.set('period', query.period);
  return params.toString();
}

/** Any change but paging goes back to page 1. */
export function withChange(query: ReportQuery, change: Partial<ReportQuery>): ReportQuery {
  return { ...query, page: 'page' in change ? (change.page as number) : 1, ...change };
}

export function setFilter(query: ReportQuery, name: ListFilter, values: string[]): ReportQuery {
  const filters = { ...query.filters };
  if (values.length) filters[name] = values;
  else delete filters[name];
  return withChange(query, { filters });
}

/** How many filters are set, for "Filters (n)": the period counts when it is not the default. */
export function activeCount(query: ReportQuery, options: { snapshot?: boolean } = {}): number {
  const lists = Object.values(query.filters).filter((v) => v?.length).length;
  const period = !options.snapshot && query.period !== DEFAULT_PERIOD ? 1 : 0;
  return lists + period;
}

export function clearFilters(query: ReportQuery): ReportQuery {
  return withChange(query, { period: DEFAULT_PERIOD, from: '', to: '', filters: {}, dateBy: null });
}

/** Click to sort: a new column starts ascending, the same column flips, a third click goes back to the default. */
export function nextSort(query: ReportQuery, column: string, defaultSort: { key: string; dir: 'asc' | 'desc' }): ReportQuery {
  const key = query.sort ?? defaultSort.key;
  const dir = query.dir ?? (query.sort ? 'asc' : defaultSort.dir);
  if (key !== column) return withChange(query, { sort: column, dir: 'asc' });
  if (dir === 'asc') return withChange(query, { sort: column, dir: 'desc' });
  return withChange(query, { sort: null, dir: null });
}

/** A column choice from the picker: at least one stays, order is kept, the default order is `null`. */
export function chooseColumns(shown: string[], defaults: string[]): string[] | null {
  if (shown.length === 0) return null;
  if (shown.length === defaults.length && shown.every((id, i) => id === defaults[i])) return null;
  return shown.slice(0, MAX_COLUMNS);
}

/** Toggle one column in the shown list; the last shown column cannot be turned off. */
export function toggleColumn(shown: string[], id: string, all: string[]): string[] {
  if (shown.includes(id)) return shown.length > 1 ? shown.filter((c) => c !== id) : shown;
  // Insert at its natural place among the shown ones
  const next = [...shown, id];
  return next.sort((a, b) => all.indexOf(a) - all.indexOf(b));
}

/** The picker's list: the shown columns first, in shown order, then the hidden ones in natural order. */
export function columnOrder(all: string[], shown: string[]): string[] {
  const known = shown.filter((id) => all.includes(id));
  return [...known, ...all.filter((id) => !known.includes(id))];
}

/** The shown columns after a drag: the picker's order, keeping only the checked ones. */
export function shownAfterMove(order: string[], shown: string[]): string[] {
  return order.filter((id) => shown.includes(id));
}

/** What the server keeps for a saved report (AC-27): the filters without columns, sort or paging. */
export function savedBody(query: ReportQuery, shown: string[], sort: { key: string; dir: 'asc' | 'desc' }, options: { snapshot?: boolean } = {}) {
  const params = toParams({ ...query, cols: null, sort: null, dir: null, page: 1 }, options);
  // A preset period stays relative, so the default is written out too
  if (!options.snapshot && query.period !== 'custom') params.set('period', query.period);
  return { filters: Object.fromEntries(params), columns: shown, sort: { column: sort.key, dir: sort.dir } };
}

/** A saved report back into an address; `saved` stays so the page knows which one it is. */
export function addressFromSaved(saved: { id: string; filters: Record<string, string>; columns: string[]; sort: { column: string; dir: 'asc' | 'desc' } }): URLSearchParams {
  const out = new URLSearchParams(saved.filters);
  if (saved.columns.length) out.set('cols', saved.columns.join(','));
  out.set('sort', saved.sort.column);
  out.set('dir', saved.sort.dir);
  out.set('saved', saved.id);
  return out;
}

/** True when two queries read the same, ignoring paging. */
export function sameQuery(a: ReportQuery, b: ReportQuery): boolean {
  return toParams({ ...a, page: 1 }).toString() === toParams({ ...b, page: 1 }).toString();
}

/** The filters a schedule of a ready made report keeps: everything shown except the period (AC-35). */
export function scheduleFilters(filters: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(filters).filter(([name]) => !['period', 'from', 'to'].includes(name)));
}

export const defaultSortOf = (info: ReportInfo) => info.defaultSort ?? { key: info.columns?.find((c) => c.sortable)?.id ?? '', dir: 'asc' as const };

/** The query with the report's default columns and sort left out, the way a plain address holds it. */
export function normalized(query: ReportQuery, info: ReportInfo, defaultSort = defaultSortOf(info)): ReportQuery {
  const defaults = info.columns?.filter((c) => c.default).map((c) => c.id) ?? [];
  const cols = query.cols ? chooseColumns(query.cols, defaults) : null;
  const isDefaultSort = query.sort === defaultSort.key && query.dir === defaultSort.dir;
  return { ...query, cols, sort: isDefaultSort ? null : query.sort, dir: isDefaultSort ? null : query.dir };
}

/** True when what is on screen differs from the saved report, both sides tidied the same way. */
export function differsFromSaved(query: ReportQuery, saved: Parameters<typeof addressFromSaved>[0], info: ReportInfo): boolean {
  return !sameQuery(normalized(query, info), normalized(parseQuery(addressFromSaved(saved)), info));
}
