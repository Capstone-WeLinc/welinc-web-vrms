import { statusLabel } from '../../../components/shared/statusLabels';
import { systemLabel } from '../../../lib/systemLabel';
import type { DeliveryEventType, DeliveryFilters, DeliveryKind, DeliveryRow, DeliveryStatus, DeliveryTarget } from '../../../lib/api/deliveriesApi';

// Spec 0029 (child 0004), AC-22: the Deliveries tab's words and URL filters. Pure, so they test
// without a browser.

export const DELIVERY_STATUSES: DeliveryStatus[] = ['FAILED', 'PENDING', 'SENT', 'DISMISSED'];
export const DELIVERY_TARGETS: DeliveryTarget[] = ['VMMS', 'BMS', 'EMAIL', 'PUSH'];
export const DELIVERY_KINDS: DeliveryKind[] = [
  'REPAIR_EVENT',
  'REFERRAL_REJECTED',
  'RETIREMENT_REQUEST',
  'REPEAT_REPAIR',
  'REGISTER_REQUEST',
  'REPAIR_UPDATE',
  'EXPEDITE_ANSWER',
  'NOTIFICATION_EMAIL',
  'NOTIFICATION_PUSH',
];

/** The target filter's words (spec 0031, AC-25: email shows as target Email). */
export const DELIVERY_TARGET_LABEL: Record<DeliveryTarget, string> = {
  VMMS: 'VMMMS',
  BMS: 'BMS',
  EMAIL: 'Email',
  PUSH: 'Phone',
};

/** Where a message went, after its kind: "to VMMMS". Email and phone kinds already say it. */
export function deliveryDestination(target: DeliveryTarget): string {
  return target === 'EMAIL' || target === 'PUSH' ? '' : `to ${systemLabel(target)}`;
}

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  PENDING: 'Sending',
  SENT: 'Sent',
  FAILED: 'Failed',
  DISMISSED: 'Dismissed',
};

export const DELIVERY_KIND_LABEL: Record<DeliveryKind, string> = {
  REPAIR_EVENT: 'Repair event',
  REFERRAL_REJECTED: 'Referral rejected',
  RETIREMENT_REQUEST: 'Retirement request',
  REPEAT_REPAIR: 'Recurring issue',
  REGISTER_REQUEST: 'Register request',
  REPAIR_UPDATE: 'Repair update',
  EXPEDITE_ANSWER: 'Expedite answer',
  NOTIFICATION_EMAIL: 'Notification email',
  NOTIFICATION_PUSH: 'Phone notification',
};

/** Reads the filters from the URL; anything unknown is left out. */
export function deliveryFiltersFrom(params: URLSearchParams): DeliveryFilters {
  const pick = <T extends string>(raw: string | null, allowed: readonly T[]) =>
    allowed.includes(raw as T) ? (raw as T) : undefined;
  return {
    status: pick(params.get('status'), DELIVERY_STATUSES),
    target: pick(params.get('target'), DELIVERY_TARGETS),
    kind: pick(params.get('kind'), DELIVERY_KINDS),
  };
}

/** The last error as people read it: "409 INVALID_REPAIR_EVENT", "TimeoutError", or null. */
export function lastErrorText(row: Pick<DeliveryRow, 'lastStatusCode' | 'lastError'>): string | null {
  if (row.lastStatusCode && row.lastError) return `${row.lastStatusCode} ${row.lastError}`;
  if (row.lastStatusCode) return String(row.lastStatusCode);
  return row.lastError;
}

// Spec 0045: the Deliveries table's words

// A referral sent back says so in its kind; a status change shows the status instead
const EVENT_WORDS: Partial<Record<DeliveryEventType, string>> = {
  OPENED: 'Opened',
  LINKS_UPDATED: 'Links updated',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
};

type Titled = Pick<DeliveryRow, 'kind' | 'target' | 'eventType' | 'repairStatus'>;

/** The message, where it went and what it said: "Repair event to VMMMS: In progress". */
export function deliveryTitle({ kind, target, eventType, repairStatus }: Titled): string {
  const title = `${DELIVERY_KIND_LABEL[kind]} ${deliveryDestination(target)}`.trim();
  const said = (eventType && EVENT_WORDS[eventType]) || (repairStatus && statusLabel(repairStatus));
  return said ? `${title}: ${said}` : title;
}

type Answered = Pick<DeliveryRow, 'target' | 'status' | 'attempts' | 'lastStatusCode'>;

/** The last answer in plain words; empty for a sent message or one not tried yet. */
export function lastAnswer({ target, status, attempts, lastStatusCode: code }: Answered): string {
  if (status === 'SENT' || attempts === 0) return '';
  if (target === 'EMAIL') return 'The email didn’t go out';
  if (target === 'PUSH') return 'The notification didn’t go out';
  const system = systemLabel(target);
  if (code === 404) return `${system} can’t receive this yet`;
  if (code === 401 || code === 403) return `${system} didn’t let VRMS in`;
  if (code && code >= 400 && code < 500) return `${system} refused this change`;
  return `${system} is not answering`;
}

type Outcome = Pick<DeliveryRow, 'kind' | 'status' | 'lastStatusCode' | 'waitingBehind'>;

/** VMMS has no route for register requests yet: its 404 is something to wait for, not a fault. */
export function notReadyYet(row: Pick<DeliveryRow, 'kind' | 'status' | 'lastStatusCode'>): boolean {
  return row.status === 'FAILED' && row.kind === 'REGISTER_REQUEST' && row.lastStatusCode === 404;
}

export function deliveryResult(row: Outcome): string {
  if (row.waitingBehind) return 'Waiting';
  return notReadyYet(row) ? 'Not ready yet' : DELIVERY_STATUS_LABEL[row.status];
}

export const DELIVERY_SECTIONS: { label: string; statuses: DeliveryStatus[] }[] = [
  { label: 'Needs you', statuses: ['FAILED'] },
  { label: 'Still sending', statuses: ['PENDING'] },
  { label: 'Done', statuses: ['SENT', 'DISMISSED'] },
];
