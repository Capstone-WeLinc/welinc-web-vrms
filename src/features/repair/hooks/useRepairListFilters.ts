import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  DEFAULT_REPAIR_LIST_FILTERS,
  readListState,
  withFilterPatch,
  writeListState,
  type RepairListFilterValues,
} from '../lib/repairListFilters';
import { nextTicketSort, readTicketSort, writeTicketSort, type TicketSort, type TicketSortKey } from '../lib/ticketSort';

const SEARCH_DELAY_MS = 300;

/**
 * The list's filters and page, read from and written to the URL (spec 0004, AC-5). Every
 * change replaces the history entry, and any filter change goes back to page 1. The search
 * box text is local and reaches the URL 300ms after typing stops.
 */
export function useRepairListFilters(seesAll: boolean) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, page } = readListState(searchParams, seesAll);
  // The sort is a way of looking, not a filter: filter changes and Clear filters keep it.
  const sort = readTicketSort(searchParams);
  const keepSort = (next: URLSearchParams, current: URLSearchParams) => writeTicketSort(next, readTicketSort(current));
  const [searchText, setSearchTextState] = useState(filters.search);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Functional updates, so a debounced search never writes back filters it read before a later change.
  const setFilters = (patch: Partial<RepairListFilterValues>) =>
    setSearchParams(
      (current) => {
        const state = readListState(current, seesAll);
        const next = withFilterPatch(state.filters, patch);
        const keys = Object.keys(patch) as (keyof RepairListFilterValues)[];
        return keys.some((k) => next[k] !== state.filters[k]) || next.view !== state.filters.view
          ? keepSort(writeListState(next, 1), current)
          : current;
      },
      { replace: true },
    );

  const setPage = (nextPage: number) =>
    setSearchParams((current) => keepSort(writeListState(readListState(current, seesAll).filters, nextPage), current), { replace: true });

  /** A header click; a new order starts again at page 1. */
  const toggleSort = (key: TicketSortKey) =>
    setSearchParams(
      (current) => writeTicketSort(writeListState(readListState(current, seesAll).filters, 1), nextTicketSort(readTicketSort(current), key)),
      { replace: true },
    );

  /** The Sort select; a new order starts again at page 1. */
  const setSort = (next: TicketSort | null) =>
    setSearchParams((current) => writeTicketSort(writeListState(readListState(current, seesAll).filters, 1), next), { replace: true });

  const setSearchText = (text: string) => {
    setSearchTextState(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFilters({ search: text.trim() }), SEARCH_DELAY_MS);
  };

  const clearFilters = () => {
    window.clearTimeout(timer.current);
    setSearchTextState('');
    // The sidebar preset stays: Clear filters clears what was added on top of it.
    setSearchParams(
      (current) => keepSort(writeListState({ ...DEFAULT_REPAIR_LIST_FILTERS, view: readListState(current, seesAll).filters.view }, 1), current),
      { replace: true },
    );
  };

  return { filters, page, sort, setSort, toggleSort, searchText, setSearchText, setFilters, setPage, clearFilters };
}
