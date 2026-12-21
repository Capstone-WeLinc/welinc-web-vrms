import api from './axios';
import type { RepairStatus } from '../../types';

// Spec 0029 (child 0004), AC-22: every message VRMS sent, or is still sending, to VMMS and BMS,
// plus notification email (spec 0031, AC-25) and phone push (spec 0035). Without a target or kind
// filter the API leaves out email and push that did not fail.
// Reading needs `audit.view`; Retry and Dismiss need `integration.respond`.

export type DeliveryStatus = 'PENDING' | 'SENT' | 'FAILED' | 'DISMISSED';
export type DeliveryTarget = 'VMMS' | 'BMS' | 'EMAIL' | 'PUSH';
export type DeliveryKind =
  | 'REPAIR_EVENT'
  | 'REFERRAL_REJECTED'
  | 'RETIREMENT_REQUEST'
  | 'REPEAT_REPAIR'
  | 'REGISTER_REQUEST'
  | 'REPAIR_UPDATE'
  | 'EXPEDITE_ANSWER'
  | 'NOTIFICATION_EMAIL'
  | 'NOTIFICATION_PUSH';

export type DeliveryEventType =
  | 'OPENED'
  | 'LINKS_UPDATED'
  | 'STATUS_UPDATED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED'
  | 'ACCEPTED'
  | 'DECLINED';

export interface DeliveryRow {
  id: string;
  createdAt: string;
  target: DeliveryTarget;
  kind: DeliveryKind;
  /** What the message says, so two for one truck read apart. Null on kinds with one meaning. */
  eventType?: DeliveryEventType | null;
  /** The ticket status a repair message carries. */
  repairStatus?: RepairStatus | null;
  status: DeliveryStatus;
  attempts: number;
  lastStatusCode: number | null;
  lastError: string | null;
  ticket: { id: string; repairNumber: string } | null;
  referral: { id: string; workOrderNumber: string | null } | null;
  /** Still retrying after 3 attempts: a missing grant shows within minutes. */
  warning: boolean;
  /** The truck the message is about, when there is one (spec 0045). */
  truck: { id: string | null; plate: string; model: string } | null;
  /** Held back by a failed message sent earlier (spec 0045). */
  waitingBehind: boolean;
}

export interface DeliveryList {
  items: DeliveryRow[];
  nextCursor: string | null;
  /** For the tab label, whatever the filter. */
  failedCount: number;
}

export interface DeliveryDetail extends DeliveryRow {
  payload: unknown;
  firstAttemptAt: string | null;
  lastAttemptAt: string | null;
  nextAttemptAt: string;
  sentAt: string | null;
  manualRetryCount: number;
  dismissReason: string | null;
}

export type DeliveryFilters = { status?: DeliveryStatus; target?: DeliveryTarget; kind?: DeliveryKind };
type DeliveryQuery = DeliveryFilters & { garageId?: string; cursor?: string; limit?: number };

/** `quiet` skips the global error toasts, for a background refetch. */
export async function getDeliveries(params: DeliveryQuery = {}, options: { quiet?: boolean; background?: boolean } = {}) {
  const response = await api.get<DeliveryList>('/vrms/deliveries', { params, quiet: options.quiet, background: options.background });
  return response.data;
}

export async function getDelivery(id: string, options: { quiet?: boolean } = {}) {
  const response = await api.get<DeliveryDetail>(`/vrms/deliveries/${encodeURIComponent(id)}`, { quiet: options.quiet });
  return response.data;
}

export async function retryDelivery(id: string) {
  const response = await api.post<DeliveryDetail>(`/vrms/deliveries/${encodeURIComponent(id)}/retry`);
  return response.data;
}

export async function dismissDelivery(id: string, reason: string) {
  const response = await api.post<DeliveryDetail>(`/vrms/deliveries/${encodeURIComponent(id)}/dismiss`, { reason });
  return response.data;
}
