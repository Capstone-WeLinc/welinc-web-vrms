import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  clearedFilters,
  patchUserListState,
  readUserListState,
  writeUserListState,
  type UserFilterPatch,
} from '../lib/userFilters';

const SEARCH_DELAY_MS = 300;

/**
 * The Users page tab, filters, sort and page, read from and written to the URL (spec 0050, AC-5).
 * Every change replaces the history entry; a filter, tab or sort change goes back to page 1. The
 * search box text is local and reaches the URL 300ms after typing stops.
 *
 * `isBlocked` reports an open dialog or confirm(): ConfirmProvider answers every open prompt
 * "no" on any URL change, so a debounced write waits until it returns false.
 */
export function useUserFilters(isBlocked: () => boolean) {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = readUserListState(searchParams);
  const [searchText, setSearchTextState] = useState(state.search);
  const [seenSearch, setSeenSearch] = useState(state.search);
  const timer = useRef<number | undefined>(undefined);

  // The address changed from outside (Back, a link): the box follows
  if (state.search !== seenSearch) {
    setSeenSearch(state.search);
    if (searchText.trim() !== state.search) setSearchTextState(state.search);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Functional updates, so a debounced search never writes back a state it read before a later change.
  const setFilters = (patch: UserFilterPatch) =>
    setSearchParams(
      (current) => {
        const before = readUserListState(current);
        const next = patchUserListState(before, patch);
        return next === before ? current : writeUserListState(next);
      },
      { replace: true },
    );

  const setPage = (page: number) =>
    setSearchParams((current) => writeUserListState({ ...readUserListState(current), page }), { replace: true });

  const setSearchText = (text: string) => {
    setSearchTextState(text);
    window.clearTimeout(timer.current);
    const write = () => {
      if (isBlocked()) timer.current = window.setTimeout(write, SEARCH_DELAY_MS);
      else setFilters({ search: text.trim() });
    };
    timer.current = window.setTimeout(write, SEARCH_DELAY_MS);
  };

  const clearFilters = () => {
    window.clearTimeout(timer.current);
    setSearchTextState('');
    setSearchParams((current) => writeUserListState(clearedFilters(readUserListState(current))), { replace: true });
  };

  return { state, searchText, setSearchText, setFilters, setPage, clearFilters };
}
