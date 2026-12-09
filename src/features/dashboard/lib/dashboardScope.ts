import type { RepairHistoryParams, RepairListParams } from '../../../lib/api/repairApi';
import type { RepairTicket } from '../../../types';

export const DASHBOARD_ADMIN_LIMIT = 10000;

export interface DashboardFetchPlan {
  /** Params for the primary `active` list (`GET /vrms/repairs`). */
  active: RepairListParams;
  /** Params for `history` (`GET /vrms/repairs/history`), or null when not needed. */
  history: RepairHistoryParams | null;
  /** Params for the viewer's own work (`GET /vrms/repairs?view=mine`), or null when not needed. */
  mine: RepairListParams | null;
}

export interface DashboardScopeOptions {
  includeHistory: boolean;
  /** True on the mechanic dashboard: every row is the viewer's own work, never narrowed by the picker. */
  ownOnly?: boolean;
  /** True on the Chief dashboard: fetches the viewer's own work separately without `garageId`. */
  includeOwn?: boolean;
  garageId: string | undefined;
  seesAll: boolean;
  inRoster: boolean;
}

/**
 * Spec 0046, AC-12 and AC-13: garage-wide dashboard lists follow the top bar's picked garage,
 * while the viewer's own work never narrows by `garageId` so tickets at another garage still show.
 */
export function dashboardFetchPlan({
  includeHistory,
  ownOnly = false,
  includeOwn = false,
  garageId,
  seesAll,
  inRoster,
}: DashboardScopeOptions): DashboardFetchPlan {
  if (ownOnly) {
    return {
      active: seesAll && inRoster ? { view: 'mine' } : {},
      history: null,
      mine: null,
    };
  }
  return {
    active: includeHistory ? { page: 1, limit: DASHBOARD_ADMIN_LIMIT, garageId } : { garageId },
    history: includeHistory ? { page: 1, limit: DASHBOARD_ADMIN_LIMIT, garageId } : null,
    mine: includeOwn && seesAll && inRoster ? { view: 'mine' } : null,
  };
}

/** The Chief's "My work" source: the unfiltered `view=mine` list when loaded, else `active` fallback. */
export function chiefOwnWork(mine: RepairTicket[] | null, active: RepairTicket[]): RepairTicket[] {
  return (mine ?? active).filter((t) => t.can.work);
}
