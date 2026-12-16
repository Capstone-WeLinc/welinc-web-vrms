import api from './axios';
import { refreshNavCounts } from '../navCounts';
import type { ClockSwitched, RepairTicket } from '../../types';
import type { LookupOption } from './vrmsConfigApi';

/**
 * AC-1: a hold reason; the rules read `code` (`parts`, `approval`, `tool`, `other`), never the name.
 * The lookup route sends `code` on every value, null on one an Admin added.
 */
export interface HoldReason extends LookupOption {
  code: string | null;
}

// Spec 0049: holds. A mechanic on the ticket (ticket.work) or an approver (ticket.hold.approve)
// puts a ticket on hold, resumes it and changes its date; an approver confirms or rejects. Every
// route answers the ticket detail, and every write sends `lastUpdatedAt`.

const base = (ticketId: string) => `/vrms/repairs/${encodeURIComponent(ticketId)}`;

/** AC-1: the active hold reasons, in their Settings order. */
export async function getHoldReasons(): Promise<HoldReason[]> {
  const response = await api.get<HoldReason[]>('/vrms/lookups/hold_reason');
  return response.data;
}

export interface HoldPartInput {
  name: string;
  quantity: number;
  supplier?: string;
  /** The Parts list value picked (spec 0051, AC-12). */
  partId?: string;
}

export interface StartHoldBody {
  reasonId: string;
  note?: string;
  /** ISO time: after now and at most 60 days after it (AC-5). */
  expectedAt: string;
  parts: HoldPartInput[];
  lastUpdatedAt: string;
}

/** AC-5 and AC-6: the ticket goes On hold at once. */
export async function startHold(ticketId: string, body: StartHoldBody): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`${base(ticketId)}/holds`, body);
  refreshNavCounts();
  return response.data;
}

/** AC-10: back to In progress; an assigned caller's clock starts with the move (spec 0039). */
export async function resumeHold(
  ticketId: string,
  body: { lastUpdatedAt: string; clockSource?: 'WEB' },
): Promise<RepairTicket & { clockSwitched?: ClockSwitched | null }> {
  const response = await api.post<RepairTicket & { clockSwitched?: ClockSwitched | null }>(
    `${base(ticketId)}/holds/current/resume`,
    body,
  );
  refreshNavCounts();
  return response.data;
}

/** AC-13: a new expected date, with a reason of 5 to 500 characters. */
export async function changeHoldDate(
  ticketId: string,
  body: { expectedAt: string; reason: string; lastUpdatedAt: string },
): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`${base(ticketId)}/holds/current`, body);
  return response.data;
}

/** AC-9: confirm an undecided hold, open or ended. */
export async function confirmHold(ticketId: string, holdId: string, lastUpdatedAt: string): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`${base(ticketId)}/holds/${encodeURIComponent(holdId)}/confirm`, {
    lastUpdatedAt,
  });
  refreshNavCounts();
  return response.data;
}

/** AC-9: reject with a reason of 5 to 500 characters; an open hold goes back to In progress. */
export async function rejectHold(
  ticketId: string,
  holdId: string,
  body: { reason: string; lastUpdatedAt: string },
): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`${base(ticketId)}/holds/${encodeURIComponent(holdId)}/reject`, body);
  refreshNavCounts();
  return response.data;
}

/** AC-18: one hold part line still to add to the ticket's costs. */
export interface HoldPartToAdd {
  id: string;
  holdId: string;
  name: string;
  quantity: number;
  supplier: string | null;
}

/**
 * AC-18: the lines of resumed, outsourced or overridden holds not yet added or dismissed (never a
 * rejected hold's), for anyone who may read the ticket. Adding them needs `ticket.costs.edit`.
 */
export async function getHoldPartsToAdd(ticketId: string): Promise<HoldPartToAdd[]> {
  const response = await api.get<HoldPartToAdd[]>(`${base(ticketId)}/hold-parts`);
  return response.data;
}

export interface AddHoldPartsBody {
  lines: { holdPartId: string; unitCost: number; quantity: number }[];
  dismiss: string[];
  lastUpdatedAt: string;
}

/** AC-18: ticked lines become part lines through the parts edit path; `dismiss` drops the rest. */
export async function addHoldParts(ticketId: string, body: AddHoldPartsBody): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`${base(ticketId)}/hold-parts/add`, body);
  return response.data;
}
