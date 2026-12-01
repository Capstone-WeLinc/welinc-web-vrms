import { useState } from 'react';
import { flashProps, useFlashPhase } from './useFlashPhase';
import { flashRows } from '../lib/live/flashRows';
import { isOwnRecent } from '../lib/live/ownWrites';

/**
 * Spec 0037, AC-11 and AC-12: for a list that is not a DataTable. Rows that are new or changed in
 * a later `rows` (a background refetch) get the landing flash; the first rows never do. Returns the
 * props to spread on a row, by its key. Unchanged refetches keep the same `rows`, so they cost nothing.
 */
export function useRowFlash<T>(rows: readonly T[], rowKey: (row: T) => string) {
  const [seen, setSeen] = useState<{ rows: readonly T[]; ids: ReadonlySet<string> | null }>({ rows, ids: null });
  if (seen.rows !== rows) {
    const ids = new Set([...flashRows(seen.rows, rows, rowKey)].filter((id) => !isOwnRecent(id)));
    setSeen({ rows, ids: ids.size ? ids : null });
  }
  const phase = useFlashPhase(seen.ids);
  return (key: string) => (seen.ids?.has(key) ? flashProps(phase) : {});
}
