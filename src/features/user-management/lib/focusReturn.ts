import type { RefObject } from 'react';
import { USERS_SEARCH_ID } from './userFilters';

// Spec 0050, AC-9 (was spec 0006, AC-9): focus goes back to the row the dialog or action started
// from (a keyboard row, else its actions trigger) while it is still on the page, otherwise to
// the search box.

function rowFocusTarget(userId: string) {
  const id = CSS.escape(userId);
  return (
    document.querySelector<HTMLElement>(`tr[data-row-id="${id}"]`) ??
    document.querySelector<HTMLElement>(`[data-row-actions="${id}"]`) ??
    document.getElementById(USERS_SEARCH_ID)
  );
}

/** Focuses the target after the list has rendered the action's result. */
export function returnFocusToRow(userId: string) {
  window.requestAnimationFrame(() => rowFocusTarget(userId)?.focus());
}

/** A ref that finds the target when read, for ResponsiveDialog's finalFocusRef, which reads it on close. */
export function rowFocusRef(userId: string): RefObject<HTMLElement | null> {
  return {
    get current() {
      return rowFocusTarget(userId);
    },
  };
}
