import { useEffect, useState } from 'react';
import { useVisiblePoll } from '../../../hooks/useVisiblePoll';
import { getTransferRequests, type TransferQueue } from '../../../lib/api/transferApi';

/**
 * Spec 0034, AC-13: every waiting transfer request on tickets the caller can read, for the Chief and
 * Admin dashboards, kept live. `enabled` false loads nothing (no `ticket.assign`).
 */
export function useTransferRequests(enabled: boolean) {
  const [queue, setQueue] = useState<TransferQueue | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getTransferRequests({ quiet: true })
      .then((next) => {
        if (!cancelled) setQueue(next);
      })
      .catch(() => {
        // The list stays hidden; the next refresh tries again
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useVisiblePoll(
    () =>
      getTransferRequests({ quiet: true }).then((next) =>
        setQueue((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
      ),
    enabled,
  );

  return {
    items: queue?.items ?? [],
    waitingCount: enabled && queue ? queue.waitingCount : null,
  };
}
