import type { RepairListParams } from '../../../lib/api/repairApi';
import { OPEN_STATUSES } from '../../../lib/repairStatus';
import type { RepairStatus } from '../../../types';
import { readRepairView, type RepairView } from './repairViews';

// Spec 0004: the list's filters and page live in the URL (AC-5). Defaults are left out of it,
// and an unknown or malformed value reads as its default.

// Every open status (spec 0010, AC-4a: the one list in lib/repairStatus.ts), so On hold,
// Outsourced, Pending approval and unassigned Open tickets can be picked too
export const OPEN_STATUS_FILTERS: readonly RepairStatus[] = OPEN_STATUSES;
export type OpenStatusFilter = 'all' | RepairStatus;

/**
 * Spec 0047: the dashboard's bar parts. `waiting`, `working` and `signoff` leave late trucks out;
 * the rest are plain statuses. Each shows as a removable chip under the search (ticket list QA,
 * Dec 2026), so the words say what the list holds.
 */
export const STAGE_LABELS = {
  waiting: 'Waiting, late left out',
  working: 'Being worked on, late left out',
  signoff: 'To sign off, late left out',
  noMechanic: 'No mechanic',
  notStarted: 'Not started',
  inRepair: 'In repair',
  onHold: 'On hold',
  outside: 'At outside shops',
} as const;
export type RepairStage = keyof typeof STAGE_LABELS;

function readStage(value: string | null): RepairStage | null {
  return Object.keys(STAGE_LABELS).find((stage): stage is RepairStage => stage === value) ?? null;
}

export type RepairListFilterValues = {
  /** The search already sent (debounced), not the text still being typed. */
  search: string;
  status: OpenStatusFilter;
  /** A mechanic id, or 'all'. Admins only. */
  mechanicId: string;
  overdue: boolean;
  stage: RepairStage | null;
  /** Spec 0029, AC-35: only open tickets whose truck VMMS removed (`?removed=1`). */
  truckRemoved: boolean;
  /** Spec 0027, AC-4: the sidebar sub page this list is (`?view=`), or none. */
  view: RepairView | null;
};

export const DEFAULT_REPAIR_LIST_FILTERS: RepairListFilterValues = {
  search: '',
  status: 'all',
  mechanicId: 'all',
  overdue: false,
  stage: null,
  truckRemoved: false,
  view: null,
};

export const REPAIR_LIST_PAGE_SIZE = 20;

/** The server's limit on `search`; a longer `q` in the URL reads as no search. */
export const SEARCH_MAX_LENGTH = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readId(value: string | null) {
  return value && UUID.test(value) ? value : 'all';
}

function readStatus(value: string | null): OpenStatusFilter {
  return OPEN_STATUS_FILTERS.find((status) => status === value) ?? 'all';
}

function readPage(value: string | null) {
  return value && /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : 1;
}

/**
 * AC-4: picking another status clears the preset (it would contradict it); other filters keep it.
 */
export function withFilterPatch(filters: RepairListFilterValues, patch: Partial<RepairListFilterValues>): RepairListFilterValues {
  const next = { ...filters, ...patch };
  if (patch.status !== undefined && patch.status !== filters.status) {
    if (patch.view === undefined) next.view = null;
    // A stage names statuses too, so picking one drops it
    if (patch.stage === undefined) next.stage = null;
  }
  return next;
}

/** Filters and page from the URL. A list of only your own tickets ignores `mechanic`. */
export function readListState(params: URLSearchParams, seesAll: boolean) {
  const search = params.get('q')?.trim() ?? '';
  const filters: RepairListFilterValues = {
    search: search.length <= SEARCH_MAX_LENGTH ? search : '',
    status: readStatus(params.get('status')),
    mechanicId: seesAll ? readId(params.get('mechanic')) : 'all',
    overdue: params.get('overdue') === '1',
    stage: readStage(params.get('stage')),
    truckRemoved: params.get('removed') === '1',
    view: readRepairView(params.get('view')),
  };
  return { filters, page: readPage(params.get('page')) };
}

/** The URL for these filters and page, with every default left out. */
export function writeListState(filters: RepairListFilterValues, page: number) {
  const params = new URLSearchParams();
  if (filters.view) params.set('view', filters.view);
  if (filters.search) params.set('q', filters.search);
  if (filters.status !== 'all') params.set('status', filters.status);
  if (filters.overdue) params.set('overdue', '1');
  if (filters.stage) params.set('stage', filters.stage);
  if (filters.truckRemoved) params.set('removed', '1');
  if (filters.mechanicId !== 'all') params.set('mechanic', filters.mechanicId);
  if (page > 1) params.set('page', String(page));
  return params;
}

/**
 * design.md "Filters on phones": the count on the Filters button. Search is left out, because it
 * stays visible beside the button.
 */
export function activeFilterCount(filters: RepairListFilterValues) {
  return [filters.status !== 'all', filters.mechanicId !== 'all', filters.overdue, filters.stage !== null, filters.truckRemoved].filter(Boolean)
    .length;
}

export function hasActiveFilters(filters: RepairListFilterValues) {
  return (
    filters.search !== '' ||
    filters.status !== 'all' ||
    filters.mechanicId !== 'all' ||
    filters.overdue ||
    filters.stage !== null ||
    filters.truckRemoved
  );
}

export function repairListParams(filters: RepairListFilterValues, page: number): RepairListParams {
  return {
    search: filters.search || undefined,
    status: filters.status === 'all' ? undefined : filters.status,
    mechanicId: filters.mechanicId === 'all' ? undefined : filters.mechanicId,
    overdue: filters.overdue || undefined,
    stage: filters.stage ?? undefined,
    truckRemoved: filters.truckRemoved || undefined,
    view: filters.view ?? undefined,
    page,
    limit: REPAIR_LIST_PAGE_SIZE,
  };
}

/** The chips for filters only a link sets (a dashboard bar part, the VMMS removed trucks card). */
export function linkFilterChips(filters: RepairListFilterValues): { id: 'stage' | 'truckRemoved'; label: string; patch: Partial<RepairListFilterValues> }[] {
  const chips: { id: 'stage' | 'truckRemoved'; label: string; patch: Partial<RepairListFilterValues> }[] = [];
  if (filters.stage) chips.push({ id: 'stage', label: STAGE_LABELS[filters.stage], patch: { stage: null } });
  if (filters.truckRemoved) chips.push({ id: 'truckRemoved', label: 'Truck removed in VMMMS', patch: { truckRemoved: false } });
  return chips;
}

/** "6 tickets" under the list, with the page once there is more than one. */
export function ticketPageInfo(total: number, page: number, last: number) {
  const count = `${total.toLocaleString('en-US')} ${total === 1 ? 'ticket' : 'tickets'}`;
  return last > 1 ? `${count}, page ${page} of ${last}` : count;
}
