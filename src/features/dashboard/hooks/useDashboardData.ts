import { useEffect, useState } from 'react';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import type { RepairHistoryRow, RepairTicket } from '../../../types';
import { getRepairHistory, getRepairs } from '../../../lib/api/repairApi';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { useCan, usePermissions } from '../../../lib/permissions/usePermissions';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { dashboardFetchPlan, type DashboardFetchPlan } from '../lib/dashboardScope';

type Snapshot = {
  active: RepairTicket[];
  history: RepairHistoryRow[];
  /** Unfiltered own-work tickets (`view=mine`) when requested by the Chief dashboard, else null. */
  mine: RepairTicket[] | null;
  totals: { active: number; history: number };
  /** Client clock when this fetch succeeded. Every time based rule is measured against it. */
  fetchedAt: number;
};

/** `quiet` for the background refetch, which reports a failure in the status line instead of a toast. */
async function fetchSnapshot(plan: DashboardFetchPlan, quiet = false): Promise<Snapshot> {
  // Admins fetch both lists together, so a half drawn dashboard never looks complete.
  // Chiefs also fetch their own work (`view=mine`, no garageId) so borrowed tickets at another garage still show.
  const [active, history, mine] = await Promise.all([
    getRepairs(plan.active, { quiet }),
    plan.history
      ? getRepairHistory(plan.history, { quiet })
      : Promise.resolve({ data: [] as RepairHistoryRow[], total: 0 }),
    plan.mine ? getRepairs(plan.mine, { quiet }).then((res) => res.data) : Promise.resolve(null),
  ]);
  return {
    active: active.data,
    history: history.data,
    mine,
    totals: { active: active.total, history: history.total },
    fetchedAt: Date.now(),
  };
}

export function useDashboardData({
  includeHistory,
  ownOnly = false,
  includeOwn = false,
}: {
  includeHistory: boolean;
  ownOnly?: boolean;
  includeOwn?: boolean;
}) {
  // Spec 0046, AC-12 and AC-13: the top bar's garage narrows garage-wide lists, never own work
  const { garageId } = useGaragePicker();
  const seesAll = useCan('ticket.view_all');
  const { inRoster } = usePermissions();
  const effectiveGarageId = ownOnly ? undefined : garageId;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);

  // The first load; retry clears the error and this runs again
  useEffect(() => {
    if (loadError) return;
    let cancelled = false;
    const plan = dashboardFetchPlan({
      includeHistory,
      ownOnly,
      includeOwn,
      garageId: effectiveGarageId,
      seesAll,
      inRoster,
    });
    fetchSnapshot(plan)
      .then((next) => {
        if (cancelled) return;
        setSnapshot(next);
        setRefreshFailed(false);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(getApiErrorMessage(err, 'The dashboard didn’t load.'));
      });
    return () => {
      cancelled = true;
    };
  }, [includeHistory, ownOnly, includeOwn, effectiveGarageId, seesAll, inRoster, loadError]);

  // Spec 0019, AC-21: every 3 seconds while visible (was 15). After one success the data stays on
  // screen; a failed refetch only changes the status line.
  const refetch = () => {
    const plan = dashboardFetchPlan({
      includeHistory,
      ownOnly,
      includeOwn,
      garageId: effectiveGarageId,
      seesAll,
      inRoster,
    });
    return fetchSnapshot(plan, true).then(
      (next) => {
        setSnapshot(next);
        setRefreshFailed(false);
      },
      (err: unknown) => {
        setRefreshFailed(true);
        throw err;
      },
    );
  };
  useLiveRefresh(refetch, { enabled: snapshot !== null && !loadError, mode: 'list', anyTicket: true });

  const retry = () => setLoadError(null);
  /** Spec 0022, AC-14: refetch now, quietly, after a change elsewhere on the page. */
  const refresh = () => {
    refetch().catch(() => undefined);
  };

  const state: 'loading' | 'error' | 'ready' = snapshot ? 'ready' : loadError ? 'error' : 'loading';
  const truncated = snapshot
    ? snapshot.totals.active > snapshot.active.length || snapshot.totals.history > snapshot.history.length
    : false;

  return {
    active: snapshot?.active ?? [],
    history: snapshot?.history ?? [],
    mine: snapshot?.mine ?? null,
    totals: snapshot?.totals ?? { active: 0, history: 0 },
    fetchedAt: snapshot?.fetchedAt ?? 0,
    state,
    errorMessage: loadError,
    refreshFailed,
    truncated,
    retry,
    refresh,
  };
}
