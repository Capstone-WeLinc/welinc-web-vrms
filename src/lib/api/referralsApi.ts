import type { FixOffer } from './aiApi';
import api from './axios';
import type { RepairTicket } from '../../types';

// Spec 0029 (child 0002): VMMS repair referrals, behind `integration.respond`.

export type ReferralStatus = 'WAITING' | 'OPENED_TICKET' | 'ADDED_TO_TICKET' | 'REJECTED';

export interface ReferralFinding {
  checklistItemId: string;
  label: string;
  note: string | null;
}

/** Spec 0029 (child 0005), AC-30: where VMMS's referral came from. */
export type ReferralSource = 'INSPECTION' | 'FUEL_ANOMALY';

/** AC-30: a referral's name: its work order, or "VMMS fuel anomaly" (it has none). */
export function referralLabel(referral: { workOrderNumber: string | null }): string {
  return referral.workOrderNumber ?? 'VMMS fuel anomaly';
}

export interface ReferralRow {
  id: string;
  receivedAt: string;
  vehiclePlate: string;
  /** Null on a fuel anomaly referral (spec 0029 child 0005, AC-30): show `referralLabel()`. */
  workOrderNumber: string | null;
  source?: ReferralSource;
  findingsCount: number;
  status: ReferralStatus;
  repairTicket: { id: string; repairNumber: string } | null;
  // Triage fields (ticket list QA, Dec 2026). Optional until every server sends them; read them
  // only through `features/repair/lib/referralRow.ts`, so a rename touches one file.
  vehicle?: { make: string | null; model: string | null } | null;
  /** The first finding's label, plus ": note" when it has one. */
  firstFinding?: string | null;
  /** The highest finding severity (`CRITICAL`, `HIGH`, …). Null until VMMS sends severities. */
  topSeverity?: string | null;
  garage?: { id: string; name: string } | null;
}

/** How many referrals each tab of the Referrals page holds, whatever the filter. */
export interface ReferralCounts {
  waiting: number;
  /** Both accepted statuses. */
  accepted: number;
  declined: number;
}

export interface ReferralList {
  items: ReferralRow[];
  nextCursor: string | null;
  /** For the tab label and the dashboard card, whatever the filter. */
  waitingCount: number;
  /** Missing from a server older than December 2026, which counts only `waitingCount`. */
  counts?: ReferralCounts;
}

export interface ReferralDetail {
  id: string;
  status: ReferralStatus;
  receivedAt: string;
  workOrderNumber: string | null;
  source?: ReferralSource;
  odometerReading: number;
  findings: ReferralFinding[];
  chiefMechanicRemarks: string | null;
  rejectionReason: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  repairTicket: { id: string; repairNumber: string } | null;
  vehicle: {
    id: string;
    plateNumber: string;
    model: string;
    isActive: boolean;
    garage: { id: string; name: string } | null;
    openTicket: { id: string; repairNumber: string; repairStatus: string; updatedAt: string } | null;
  };
}

/**
 * Several statuses go as one comma list, which a server from before `counts` refuses with a 400.
 * `quiet` skips the global error toasts, for a background refetch.
 */
export async function getReferrals(
  { statuses, ...rest }: { statuses?: ReferralStatus[]; cursor?: string; limit?: number; garageId?: string } = {},
  options: { quiet?: boolean; background?: boolean } = {},
) {
  const params = { ...rest, status: statuses?.join(',') };
  const response = await api.get<ReferralList>('/vrms/referrals', { params, quiet: options.quiet, background: options.background });
  return response.data;
}

export async function getReferral(id: string) {
  const response = await api.get<ReferralDetail>(`/vrms/referrals/${encodeURIComponent(id)}`);
  return response.data;
}

/** One finding as an issue line on the open ticket (AC-9). */
export interface ReferralIssueLine {
  description: string;
  categoryId: string;
  offers?: FixOffer[];
}

/** AC-9: the findings join the truck's open ticket; `updatedAt` is that ticket as loaded. */
export async function addReferralToTicket(id: string, body: { issues: ReferralIssueLine[]; updatedAt: string }) {
  const response = await api.post<RepairTicket>(`/vrms/referrals/${encodeURIComponent(id)}/add-to-ticket`, body);
  return response.data;
}

/** AC-10: sent back to VMMS with a reason of 5 to 500 characters. */
export async function rejectReferral(id: string, reason: string) {
  const response = await api.post<ReferralDetail>(`/vrms/referrals/${encodeURIComponent(id)}/reject`, { reason });
  return response.data;
}
