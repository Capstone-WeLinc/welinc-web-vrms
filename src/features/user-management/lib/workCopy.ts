// Spec 0050: the open and overdue counts as the list and the dialog word them.

/** "6 open", or "No open tickets". */
export function openCountText(total: number) {
  return total > 0 ? `${total} open` : 'No open tickets';
}

/** "6 open · 1 overdue" for a crew row; the overdue part only above 0. */
export function loadText(total: number, overdue: number | undefined) {
  const open = `${total} open`;
  return overdue ? `${open} · ${overdue} overdue` : open;
}
