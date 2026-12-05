import type { EntryListParams, EntrySort, EntryStatusFilter } from '../../../lib/api/knowledgeApi';

// Spec 0044, AC-6 and AC-8: the library's search, filters and page live in the URL. Defaults are
// left out of it, and an unknown or malformed value reads as its default. A mechanic always gets
// Active guides sorted by Most seen, whatever the URL says.

/** The rail's "To look at" views. `active` is the default and never written to the URL. */
export type LibraryView = 'active' | 'drafts' | 'inactive';

export const LOOK_AT_VIEWS: { value: Exclude<LibraryView, 'active'>; label: string; status: EntryStatusFilter }[] = [
  { value: 'drafts', label: 'Drafts', status: 'DRAFT' },
  { value: 'inactive', label: 'Inactive', status: 'INACTIVE' },
];

export const SORTS: { value: EntrySort; label: string }[] = [
  { value: 'seen', label: 'Most seen' },
  { value: 'updated', label: 'Recently changed' },
  { value: 'name', label: 'Name, A to Z' },
];

export type LibraryFilterValues = {
  /** The search already sent (debounced), not the text still being typed. */
  q: string;
  /** A system (category) id, or 'all'. */
  system: string;
  view: LibraryView;
  sort: EntrySort;
};

export const DEFAULT_LIBRARY_FILTERS: LibraryFilterValues = { q: '', system: 'all', view: 'active', sort: 'seen' };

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
  const view = LOOK_AT_VIEWS.find((v) => v.value === params.get('view'))?.value;
  const sort = SORTS.find((s) => s.value === params.get('sort'))?.value;
  const filters: LibraryFilterValues = {
    q: q.length <= SEARCH_MAX_LENGTH ? q : '',
    system: system && UUID.test(system) ? system : 'all',
    view: isEditor ? (view ?? 'active') : 'active',
    sort: isEditor ? (sort ?? DEFAULT_LIBRARY_FILTERS.sort) : 'seen',
  };
  return { filters, page: readPage(params.get('page')) };
}

/** The URL for these filters and page, with every default left out. */
export function writeLibraryState(filters: LibraryFilterValues, page: number) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.system !== 'all') params.set('system', filters.system);
  if (filters.view !== 'active') params.set('view', filters.view);
  if (filters.sort !== DEFAULT_LIBRARY_FILTERS.sort) params.set('sort', filters.sort);
  if (page > 1) params.set('page', String(page));
  return params;
}

export function viewStatus(view: LibraryView): EntryStatusFilter {
  return LOOK_AT_VIEWS.find((v) => v.value === view)?.status ?? 'ACTIVE';
}

export function libraryParams(filters: LibraryFilterValues, page: number): EntryListParams {
  return {
    q: filters.q || undefined,
    categoryId: filters.system === 'all' ? undefined : filters.system,
    status: viewStatus(filters.view),
    sort: filters.sort,
    page,
  };
}

/** The first sentence of the symptoms, for the quick look (AC-7a). */
export function firstSentence(text: string) {
  const line = text.trim().split('\n')[0] ?? '';
  return /^.*?[.!?](?=\s|$)/.exec(line)?.[0] ?? line;
}
