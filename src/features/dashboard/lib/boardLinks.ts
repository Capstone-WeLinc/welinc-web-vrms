// Where each thing on a board opens. Bar parts use the list's `stage=` filter so the counts match (spec 0047).
import { REFERRALS_PATH } from '../../repair/lib/referrals';
import type { DashboardGarageParts, DashboardGarageRow, DashboardNeedRow } from '../../../types/dashboard';

export function ticketPath(ticketId: string) {
  return `/repairs/${encodeURIComponent(ticketId)}`;
}

export function needRowPath(row: Pick<DashboardNeedRow, 'ticketId'>) {
  // A VMMS report with no ticket yet is answered on Referrals from VMMS
  return row.ticketId ? ticketPath(row.ticketId) : REFERRALS_PATH;
}

export const LATE_PATH = '/repairs?view=open&overdue=1';

/** The Admin bar parts: late first, so the other three leave late trucks out. */
export const GARAGE_PART_PATHS: Record<keyof DashboardGarageRow['parts'], string> = {
  late: LATE_PATH,
  waiting: '/repairs?view=open&stage=waiting',
  working: '/repairs?view=open&stage=working',
  signoff: '/repairs?view=open&stage=signoff',
};

/** The one garage bar: plain statuses, late trucks included. */
export const STATUS_PART_PATHS: Record<keyof DashboardGarageParts, string> = {
  noMechanic: '/repairs?view=open&stage=noMechanic',
  notStarted: '/repairs?view=open&stage=notStarted',
  inRepair: '/repairs?view=open&stage=inRepair',
  // Spec 0049, AC-21: the On hold part opens the On hold sub page
  onHold: '/repairs?view=onhold',
  signoff: '/repairs?view=open&status=FOR_VERIFICATION',
  outside: '/repairs?view=open&stage=outside',
};

export function mechanicPath(mechanicId: string) {
  return `/repairs?view=open&mechanic=${encodeURIComponent(mechanicId)}`;
}
