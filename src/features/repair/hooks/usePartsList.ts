import { useEffect, useState } from 'react';
import { getPartsList, type LookupOption } from '../../../lib/api/vrmsConfigApi';

/**
 * Spec 0051, AC-13: the active Parts list, loaded once while `enabled`; null until it loads or when
 * it fails. The field works as plain text without it, so a failure is not shown.
 */
export function usePartsList(enabled = true): LookupOption[] | null {
  const [parts, setParts] = useState<LookupOption[] | null>(null);
  const load = enabled && parts === null;
  useEffect(() => {
    if (!load) return;
    let cancelled = false;
    getPartsList()
      .then((list) => {
        if (!cancelled) setParts(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [load]);
  return parts;
}
