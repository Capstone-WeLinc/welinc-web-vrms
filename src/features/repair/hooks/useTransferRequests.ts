import { useEffect, useState } from 'react';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { getTransferRequests, type TransferQueue } from '../../../lib/api/transferApi';

/**
 * Spec 0034, AC-13: every waiting transfer request on tickets the caller can read, for the Chief and
 * Admin dashboards, kept live. `enabled` false loads nothing (no `ticket.assign`).
 */
export function useTransferRequests(enabled: boolean) {
  const [queue, setQueue] = useState<TransferQueue | null>(null);

  const { garageId } = useGaragePicker();

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getTransferRequests({ quiet: true, garageId })
      .then((next) => {
        if (!cancelled) setQueue(next);
      })
      .catch(() => {
        // The list stays hidden; the next refresh tries again
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, garageId]);

  useLiveRefresh(
    () =>
      getTransferRequests({ quiet: true, garageId }).then((next) =>
        setQueue((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
      ),
    { enabled: enabled, mode: 'list', anyTicket: true },
  );

  return {
    items: queue?.items ?? [],
    waitingCount: enabled && queue ? queue.waitingCount : null,
  };
}
