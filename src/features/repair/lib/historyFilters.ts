import { ALL_TIME, type DateRangeValue, type ResolvedRange } from '../../../components/shared/date-range/dateRange';
import type { RepairHistoryParams } from '../../../lib/api/repairApi';
import type { RepairHistorySummary } from '../../../types';

export type Outcome = 'all' | 'CLOSED' | 'CANCELLED';

export type HistoryFilterValues = {
  search: string;
  outcome: Outcome;
  /** A verifier's user id, or 'all'. */
  verifierId: string;
  range: DateRangeValue;
};

export const DEFAULT_HISTORY_FILTERS: HistoryFilterValues = {
  search: '',
  outcome: 'all',
  verifierId: 'all',
  range: ALL_TIME,
};

export const HISTORY_PAGE_SIZE = 20;

export function hasActiveFilters(filters: HistoryFilterValues) {
  return (
    filters.search.trim() !== '' ||
    filters.outcome !== 'all' ||
    filters.verifierId !== 'all' ||
    filters.range.preset !== 'all'
  );
}

/** The request for these filters, or null while a Custom range is unfinished or invalid. */
export function historyParams(
  filters: HistoryFilterValues,
  search: string,
  range: ResolvedRange,
  page: number,
): RepairHistoryParams | null {
  if (range.status !== 'ready') return null;
  return {
    search: search.trim() || undefined,
    status: filters.outcome === 'all' ? undefined : filters.outcome,
    verifiedBy: filters.verifierId === 'all' ? undefined : filters.verifierId,
    from: range.from,
    to: range.to,
    page,
    limit: HISTORY_PAGE_SIZE,
  };
}

/**
 * The mechanic's Finished sub page is Repair history with `?mechanic=me` (ticket list QA, Dec
 * 2026). The address keeps it, so the sidebar link and a reload land on the same list.
 */
export const MINE_PARAM = 'mechanic';
export const MINE_VALUE = 'me';
export const MINE_CHIP_LABEL = 'Only my repairs';

export function readMine(params: URLSearchParams) {
  return params.get(MINE_PARAM) === MINE_VALUE;
}

/** The request with the mine filter on top; null (an unfinished range) stays null. */
export function withMine(params: RepairHistoryParams | null, mine: boolean): RepairHistoryParams | null {
  if (!params || !mine) return params;
  return { ...params, mechanic: MINE_VALUE };
}

/** A summary card that filters the list (QA, Dec 2026): Finished is every outcome. */
export type HistoryTile = 'finished' | 'closed' | 'cancelled';

const TILE_OUTCOME: Record<HistoryTile, Outcome> = { finished: 'all', closed: 'CLOSED', cancelled: 'CANCELLED' };

/** The card shows pressed while its outcome is the one filtering the list. */
export function tileSelected(tile: HistoryTile, outcome: Outcome) {
  return TILE_OUTCOME[tile] === outcome;
}

/** Pressing a card filters to its outcome; pressing the pressed card goes back to every outcome. */
export function outcomeAfterTile(tile: HistoryTile, outcome: Outcome): Outcome {
  const target = TILE_OUTCOME[tile];
  return target === outcome ? 'all' : target;
}

/** "6% of finished" under Cancelled; null with nothing finished. */
export function cancelledShare(summary: Pick<RepairHistorySummary, 'finished' | 'cancelled'> | null): string | null {
  if (!summary || summary.finished === 0) return null;
  const share = (summary.cancelled / summary.finished) * 100;
  return `${share > 0 && share < 1 ? 'Under 1' : Math.round(share)}% of finished`;
}

/**
 * The same filters with every outcome, one row: the server's summary follows `status`, so the cards
 * would read 0 for the outcomes not picked. Null (an unfinished range) stays null.
 */
export function totalsParams(params: RepairHistoryParams | null): RepairHistoryParams | null {
  return params && { ...params, status: undefined, page: 1, limit: 1 };
}

/** "120 closed repairs, page 1 of 6" under the table. */
export function historyPageInfo(outcome: Outcome, total: number, page: number, last: number) {
  const kind = outcome === 'CLOSED' ? 'closed' : outcome === 'CANCELLED' ? 'cancelled' : 'finished';
  return `${total.toLocaleString('en-US')} ${kind} ${total === 1 ? 'repair' : 'repairs'}, page ${page} of ${last}`;
}

/** The Closed column keeps its date on one line and never narrower than the date (QA, Dec 2026). */
export const CLOSED_COLUMN_CLASS = 'w-28 min-w-28 whitespace-nowrap';
