import type { FixOffer } from './aiApi';
import api from './axios';
import type { RepairTicket } from '../../types';

// Spec 0029 (child 0002): VMMS repair referrals, behind `integration.respond`.

export type ReferralStatus = 'WAITING' | 'OPENED_TICKET' | 'ADDED_TO_TICKET' | 'REJECTED';

export interface ReferralFinding {
  checklistItemId: string;
  label: string;
  note: string | null;
  // Spec 0052, AC-5 and AC-14: what VMMS's inspection adds, each null or missing when it didn't come
  mechanicNote?: string | null;
  expectedResult?: string | null;
  measurement?: ReferralMeasurement | null;
  partsUsed?: string | null;
  quantity?: string | null;
}

export interface ReferralMeasurement {
  label: string | null;
  unit: string | null;
  value: number;
  min: number | null;
  max: number | null;
  /** Worked out by the server. */
  outOfRange: boolean;
}

/** Spec 0052, AC-6 and AC-7: the inspection, or the fill up behind a fuel anomaly. */
export interface ReferralDetails {
  scheduleTitle?: string | null;
  checklistType?: string | null;
  checklistVersion?: number | null;
  priority?: 'HIGH' | 'MEDIUM' | 'LOW' | null;
  mechanicName?: string | null;
  chiefMechanicName?: string | null;
  /** The outside shop that did the maintenance; null when VMMS did it in house. */
  outsourcedProvider?: string | null;
  inspectedAt?: string | null;
  mechanicRemarks?: string | null;
  /** The VRMS garage the inspection was at, when it is linked. */
  garage?: { id: string; name: string } | null;
  fuel?: {
    entryDate: string | null;
    liters: number | null;
    stationName: string | null;
    efficiencyKmPerL: number | null;
    rollingAverageKmPerL: number | null;
    thresholdPercent: number | null;
    filledBy: string | null;
  };
}

/** Spec 0052, AC-14: VRMS's own copy of one photo the referral listed. */
export interface ReferralPhoto {
  id: string;
  checklistItemId: string;
  fileName: string;
  state: 'PENDING' | 'COPIED' | 'SKIPPED' | 'FAILED';
  reason: string | null;
  /** Removed on the ticket, so it has no link any more. */
  removed: boolean;
  url: string | null;
  thumbnailUrl: string | null;
}

/** Spec 0052, AC-26: what the inspection says, the same on the referral and on its ticket. */
export interface ReferralInspectionData {
  id: string;
  receivedAt: string;
  workOrderNumber: string | null;
  source?: ReferralSource;
  odometerReading: number;
  findings: ReferralFinding[];
  chiefMechanicRemarks: string | null;
  // Missing from a server older than spec 0052
  details?: ReferralDetails | null;
  photos?: ReferralPhoto[];
  /** "20 of 27 photos", when VMMS sent more than VRMS keeps. */
  photosCut?: { kept: number; sent: number } | null;
}

/** Spec 0029 (child 0005), AC-30: where VMMS's referral came from. */
export type ReferralSource = 'INSPECTION' | 'FUEL_ANOMALY';

/** AC-30: a referral's name: its work order, or "VMMS fuel anomaly" (it has none). */
export function referralLabel(referral: { workOrderNumber: string | null }): string {
  return referral.workOrderNumber ?? 'VMMMS fuel anomaly';
}

export interface ReferralRow {
  id: string;
  receivedAt: string;
  vehiclePlate: string;
  /** Null on a fuel anomaly referral (spec 0029 child 0005, AC-30): show `referralLabel()`. */
  workOrderNumber: string | null;
  source?: ReferralSource;
  findingsCount: number;
  /** Spec 0052, AC-14: the photos copied so far. */
  photoCount?: number;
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

export interface ReferralDetail extends ReferralInspectionData {
  status: ReferralStatus;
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

export async function getReferral(id: string, options: { quiet?: boolean; background?: boolean } = {}) {
  const response = await api.get<ReferralDetail>(`/vrms/referrals/${encodeURIComponent(id)}`, options);
  return response.data;
}

/** Spec 0052, AC-12: tries the photos that could not be copied from VMMS again. */
export async function retryReferralPhotos(id: string) {
  const response = await api.post<{ photos: ReferralPhoto[] }>(`/vrms/referrals/${encodeURIComponent(id)}/photos/retry`);
  return response.data;
}

/** Spec 0052, AC-26: the VMMS inspections behind a ticket, for anyone who can see the ticket. */
export async function getTicketReferrals(ticketId: string) {
  const response = await api.get<{ items: ReferralInspectionData[] }>(`/vrms/repairs/${encodeURIComponent(ticketId)}/referrals`);
  return response.data.items;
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
