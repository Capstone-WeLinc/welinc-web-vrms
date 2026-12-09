import api from './axios';
import type { RepairStatus, RepairTicket } from '../../types';
import type { LookupOption } from './vrmsConfigApi';

// Spec 0034: transfer requests. A mechanic on the ticket asks (ticket.work); a Chief or Admin
// decides (ticket.assign); the requester may withdraw. Every decision answers the ticket detail.

/** AC-2: the active reasons, in their Settings order. */
export async function getTransferReasons(): Promise<LookupOption[]> {
  const response = await api.get<LookupOption[]>('/vrms/lookups/transfer_reason');
  return response.data;
}

export interface TransferRequestBody {
  reasonId: string;
  note?: string;
  suggestedMechanicId?: string;
}

/** AC-1 and AC-2: ask to be taken off the ticket. */
export async function requestTransfer(ticketId: string, body: TransferRequestBody) {
  await api.post(`/vrms/repairs/${encodeURIComponent(ticketId)}/transfer-requests`, body);
}

/** AC-5: the replacement may be left out only when another mechanic stays on the ticket. */
export async function approveTransfer(id: string, replacementMechanicId?: string) {
  const response = await api.post<RepairTicket>(`/vrms/transfer-requests/${encodeURIComponent(id)}/approve`, {
    replacementMechanicId,
  });
  return response.data;
}

/** AC-6: rejected with a reason of 5 to 500 characters. */
export async function rejectTransfer(id: string, reason: string) {
  const response = await api.post<RepairTicket>(`/vrms/transfer-requests/${encodeURIComponent(id)}/reject`, { reason });
  return response.data;
}

/** AC-7: the requester takes it back. */
export async function withdrawTransfer(id: string) {
  const response = await api.post<RepairTicket>(`/vrms/transfer-requests/${encodeURIComponent(id)}/withdraw`);
  return response.data;
}

/** AC-13: one waiting request on the dashboards. */
export interface TransferQueueItem {
  id: string;
  repairTicketId: string;
  repairNumber: string;
  vehiclePlate: string;
  ticketStatus: RepairStatus;
  requesterName: string;
  reason: string;
  note: string | null;
  createdAt: string;
}

export interface TransferQueue {
  items: TransferQueueItem[];
  waitingCount: number;
}

/** AC-13: the waiting requests on tickets the caller can read, oldest first. */
export async function getTransferRequests(options: { quiet?: boolean; garageId?: string } = {}) {
  const response = await api.get<TransferQueue>('/vrms/transfer-requests', { params: { garageId: options.garageId }, quiet: options.quiet });
  return response.data;
}
