// Spec 0037, AC-11 and AC-12: which rows of a list flash after a background refetch.

/** AC-12: more rows than this changing at once is a reload, not an update. */
export const FLASH_ROW_CAP = 10;

/**
 * The keys of rows that are new or whose values differ from the previous load. Nothing without a
 * previous load, and nothing when more than `cap` rows changed. Rows that left simply go.
 */
export function flashRows<T>(
  previous: readonly T[] | null | undefined,
  next: readonly T[],
  rowKey: (row: T) => string,
  cap = FLASH_ROW_CAP,
): ReadonlySet<string> {
  const none: ReadonlySet<string> = new Set();
  if (!previous) return none;
  const before = new Map(previous.map((row) => [rowKey(row), JSON.stringify(row)]));
  const changed = new Set<string>();
  for (const row of next) {
    const key = rowKey(row);
    if (before.get(key) !== JSON.stringify(row)) changed.add(key);
  }
  return changed.size > cap ? none : changed;
}
