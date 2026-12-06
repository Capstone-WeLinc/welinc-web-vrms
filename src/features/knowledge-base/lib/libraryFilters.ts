import type { EntryListParams, EntryStatusFilter, SearchParams, SearchSort } from '../../../lib/api/knowledgeApi';

// Spec 0044, AC-6 and AC-8: the library's search, filters and page live in the URL. Defaults are
// left out of it, and an unknown or malformed value reads as its default. A mechanic always gets
// Active guides sorted by Most seen, whatever the URL says.

/** The toolbar's Status menu. `active` is the default and never written to the URL; needs review lives in Suggestions. */
export type LibraryView = 'active' | 'drafts' | 'inactive';

export const STATUS_VIEWS: { value: LibraryView; label: string; status: EntryStatusFilter }[] = [
  { value: 'active', label: 'Active', status: 'ACTIVE' },
  { value: 'drafts', label: 'Drafts', status: 'DRAFT' },
  { value: 'inactive', label: 'Inactive', status: 'INACTIVE' },
];

export const SORTS: { value: SearchSort; label: string }[] = [
  { value: 'best', label: 'Best match' },
  { value: 'used', label: 'Most used' },
  { value: 'lowest_rate', label: 'Lowest fixed first time' },
  { value: 'name', label: 'Name, A to Z' },
  { value: 'updated', label: 'Recently changed' },
];

/** Best match only exists while a search is active, and is where a search starts (AC-8). */
export const sortsFor = (q: string) => SORTS.filter((s) => s.value !== 'best' || q !== '');
const defaultSort = (q: string): SearchSort => (q ? 'best' : 'used');

export type LibraryFilterValues = {
  /** The search already sent (debounced), not the text still being typed. */
  q: string;
  /** A system (category) id, or 'all'. */
  system: string;
  view: LibraryView;
  sort: SearchSort;
  /** A truck model key ("make|model"), or 'all'. */
  model: string;
};

export const DEFAULT_LIBRARY_FILTERS: LibraryFilterValues = { q: '', system: 'all', view: 'active', sort: 'used', model: 'all' };

export const LIBRARY_PAGE_SIZE = 20;

/** The server's limit on `q`; a longer `q` in the URL reads as no search. */
export const SEARCH_MAX_LENGTH = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readPage(value: string | null) {
  return value && /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : 1;
}

export function readLibraryState(params: URLSearchParams, isEditor: boolean) {
  const q = params.get('q')?.trim() ?? '';
  const system = params.get('system');
  const view = STATUS_VIEWS.find((v) => v.value === params.get('view'))?.value;
  const sort = sortsFor(q).find((s) => s.value === params.get('sort'))?.value;
  const model = params.get('model');
  const filters: LibraryFilterValues = {
    q: q.length <= SEARCH_MAX_LENGTH ? q : '',
    system: system && UUID.test(system) ? system : 'all',
    view: isEditor ? (view ?? 'active') : 'active',
    sort: isEditor ? (sort ?? defaultSort(q)) : defaultSort(q),
    model: model && model.length <= 201 && model.includes('|') ? model : 'all',
  };
  return { filters, page: readPage(params.get('page')) };
}

/** The URL for these filters and page, with every default left out. */
export function writeLibraryState(filters: LibraryFilterValues, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.system !== 'all') params.set('system', filters.system);
  if (filters.view !== 'active') params.set('view', filters.view);
  if (filters.model !== 'all') params.set('model', filters.model);
  if (filters.sort !== defaultSort(filters.q)) params.set('sort', filters.sort);
  if (page > 1) params.set('page', String(page));
  return params;
}

export function viewStatus(view: LibraryView): EntryStatusFilter {
  return STATUS_VIEWS.find((v) => v.value === view)?.status ?? 'ACTIVE';
}

/** The list call, never with `q`: it gives the rail's counts and the model list, whatever is typed. */
export function libraryParams(filters: LibraryFilterValues, page: number): EntryListParams {
  return {
    categoryId: filters.system === 'all' ? undefined : filters.system,
    status: viewStatus(filters.view),
    view: filters.view === 'active' ? undefined : filters.view,
    model: filters.model === 'all' ? undefined : filters.model,
    sort: filters.sort === 'best' ? 'used' : filters.sort,
    page: filters.q ? 1 : page,
  };
}

/** The search call, used while `q` is set. */
export function searchParams(filters: LibraryFilterValues, page: number): SearchParams | null {
  if (!filters.q) return null;
  return {
    q: filters.q,
    system: filters.system === 'all' ? undefined : filters.system,
    model: filters.model === 'all' ? undefined : filters.model,
    view: filters.view === 'active' ? undefined : filters.view,
    sort: filters.sort,
    limit: LIBRARY_PAGE_SIZE,
    page,
  };
}

/** The first sentence of the symptoms, for a row's one muted line. */
export function firstSentence(text: string) {
  const line = text.trim().split('\n')[0] ?? '';
  return /^.*?[.!?](?=\s|$)/.exec(line)?.[0] ?? line;
}
