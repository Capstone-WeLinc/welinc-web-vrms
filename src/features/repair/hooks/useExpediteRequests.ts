import { useEffect, useState } from 'react';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { getExpediteRequests, type ExpediteRequestList } from '../../../lib/api/expediteApi';

/**
 * Spec 0029 (child 0003), AC-18: every waiting BMS expedite request, for the Admin dashboard,
 * kept live like the referrals tile. `enabled` false loads nothing (no `integration.respond`).
 */
export function useExpediteRequests(enabled: boolean) {
  const [list, setList] = useState<ExpediteRequestList | null>(null);

  const { garageId } = useGaragePicker();

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getExpediteRequests({ quiet: true, garageId })
      .then((next) => {
        if (!cancelled) setList(next);
      })
      .catch(() => {
        // The tile and list stay hidden; the next refresh tries again
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, garageId]);

  useLiveRefresh(
    () =>
      getExpediteRequests({ quiet: true, garageId }).then((next) =>
        setList((prev) => (prev && JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
      ),
    { enabled: enabled, mode: 'list', anyTicket: true, queue: 'expedite' },
  );

  return {
    items: list?.items ?? [],
    waitingCount: enabled && list ? list.waitingCount : null,
  };
}
