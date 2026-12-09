import api from './axios';
import type { OutsourceJob, RepairTicket } from '../../types';
import type { LookupOption } from './vrmsConfigApi';

// Spec 0038: outside shop jobs. Sending and bringing back need ticket.outsource; the job's money
// needs ticket.outsource.costs (0038 AC-3). Every write answers the ticket detail.

export interface OutsourceShop {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  address: string | null;
  /** Spec 0040, AC-2: near the ticket's garage. Absent from an older backend. */
  near?: boolean;
}

/** 0002 AC-15: what the Send to outside shop dialog needs, read when it opens. */
export interface OutsourceContext {
  shops: OutsourceShop[];
  /** The ticket's garage, which `near` is measured from (spec 0040). */
  garageName?: string;
  /** True when VMMS didn't answer and the list is a kept copy: a send would answer 503. */
  stale: boolean;
  reasons: LookupOption[];
  freeMechanics: number;
  workRequestedDraft: string;
  nextJobOrderNumber: string;
}

export async function getOutsourceContext(ticketId: string): Promise<OutsourceContext> {
  const response = await api.get<OutsourceContext>(`/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/context`, { quiet: true });
  return response.data;
}

export interface SendToShopBody {
  vmmsProviderId: string;
  reasonId: string;
  reasonNote?: string;
  workRequested: string;
  sentAt: string;
  expectedAt: string;
  authorizedAmount?: number;
  lastUpdatedAt: string;
}

/** 0002 AC-16: send the ticket to the shop. */
export async function sendToShop(ticketId: string, body: SendToShopBody): Promise<{ job: OutsourceJob; ticket: RepairTicket }> {
  const response = await api.post<{ job: OutsourceJob; ticket: RepairTicket }>(
    `/vrms/repairs/${encodeURIComponent(ticketId)}/outsource`,
    body,
  );
  return response.data;
}

/** 0002 AC-26: store the job order when the send couldn't; answers the stored file when one exists. */
export async function retryJobOrder(ticketId: string): Promise<{ attachment: { id: string; fileName: string } }> {
  const response = await api.post<{ attachment: { id: string; fileName: string } }>(
    `/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/job-order`,
    undefined,
    { quiet: true },
  );
  return response.data;
}

export interface CloseShopJobBody {
  receiptIds: string[];
  finalCost: number;
  returnedAt: string;
  inspectionNote?: string;
  lastUpdatedAt: string;
}

/** 0003 AC-35: close the job; it closes the ticket or waits for approval. */
export async function closeShopJob(
  ticketId: string,
  body: CloseShopJobBody,
): Promise<{ ticket: RepairTicket; job: OutsourceJob; approvalNeeded: boolean }> {
  const response = await api.post<{ ticket: RepairTicket; job: OutsourceJob; approvalNeeded: boolean }>(
    `/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/close`,
    body,
  );
  return response.data;
}

/** 0004 AC-43: approve the shop cost; the ticket closes. Never the closer (403). */
export async function approveShopJob(ticketId: string, lastUpdatedAt: string): Promise<{ ticket: RepairTicket; job: OutsourceJob }> {
  const response = await api.post<{ ticket: RepairTicket; job: OutsourceJob }>(
    `/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/approve`,
    { lastUpdatedAt },
  );
  return response.data;
}

/** 0004 AC-45: return the close to the closer with a reason; the ticket goes back to Outsourced. */
export async function returnShopJob(ticketId: string, reason: string, lastUpdatedAt: string): Promise<{ ticket: RepairTicket; job: OutsourceJob }> {
  const response = await api.post<{ ticket: RepairTicket; job: OutsourceJob }>(
    `/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/return`,
    { reason, lastUpdatedAt },
  );
  return response.data;
}

/** 0002 AC-29: the shop can't do it; the ticket goes back to Open with no shop. */
export async function bringBackInHouse(ticketId: string, reason: string, lastUpdatedAt: string): Promise<{ ticket: RepairTicket }> {
  const response = await api.post<{ ticket: RepairTicket }>(`/vrms/repairs/${encodeURIComponent(ticketId)}/outsource/bring-back`, {
    reason,
    lastUpdatedAt,
  });
  return response.data;
}

// ── Outside shops section (0001 AC-9 to AC-12) ─────────────────────────────

export type ShopPeriod = 'month' | 'quarter' | 'year' | 'all';

export interface ShopNumbers {
  vmmsProviderId: string;
  name: string;
  listed: boolean;
  contact: { contactPerson: string | null; phone: string | null; address: string | null } | null;
  jobsSent: number;
  atShopNow: number;
  closedJobs: number;
  avgDaysAtShop: number | null;
  avgDaysPromised: number | null;
  onTimeShare: number | null;
  /** Null without ticket.outsource.costs or ticket.costs.view. */
  spend: number | null;
  sentBack: number;
}

export interface OutsideShopsList {
  period: ShopPeriod;
  stale: boolean;
  vmmsReached: boolean;
  shops: ShopNumbers[];
}

export async function getOutsideShopNumbers(period: ShopPeriod, garageId?: string): Promise<OutsideShopsList> {
  const response = await api.get<OutsideShopsList>('/vrms/outside-shops', { params: { period, garageId } });
  return response.data;
}

export interface ShopJobRow {
  jobId: string;
  jobOrderNumber: string;
  ticketId: string;
  plate: string;
  state: OutsourceJob['state'];
  sentAt: string;
  expectedAt: string;
  returnedAt: string | null;
  finalCost: number | null;
}

export async function getShopJobs(vmmsProviderId: string, cursor?: string, garageId?: string): Promise<{ data: ShopJobRow[]; nextCursor: string | null }> {
  const response = await api.get<{ data: ShopJobRow[]; nextCursor: string | null }>(
    `/vrms/outside-shops/${encodeURIComponent(vmmsProviderId)}/jobs`,
    { params: { cursor, garageId } },
  );
  return response.data;
}
