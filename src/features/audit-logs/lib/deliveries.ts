import type { DeliveryFilters, DeliveryItem, DeliveryKind, DeliveryRow, DeliveryStatus, DeliveryTarget } from '../../../lib/api/deliveriesApi';

// Spec 0029 (child 0004), AC-22: the Deliveries tab's words and URL filters. Pure, so they test
// without a browser.

export type AuditView = 'activity' | 'deliveries';

export function auditView(raw: string | null): AuditView {
  return raw === 'deliveries' ? 'deliveries' : 'activity';
}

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
  VMMS: 'VMMS',
  BMS: 'BMS',
  EMAIL: 'Email',
  PUSH: 'Phone',
};

/** Where a message went, after its kind: "to VMMS". Email and phone kinds already say it. */
export function deliveryDestination(target: DeliveryTarget): string {
  return target === 'EMAIL' || target === 'PUSH' ? '' : `to ${target}`;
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

/** The URL for the Deliveries tab with these filters. */
export function deliveryParams(filters: DeliveryFilters): Record<string, string> {
  return {
    view: 'deliveries',
    ...(filters.status && { status: filters.status }),
    ...(filters.target && { target: filters.target }),
    ...(filters.kind && { kind: filters.kind }),
  };
}

/** What the message is about: its ticket, the referral it answers, or nothing. */
export function deliverySubject(row: Pick<DeliveryRow, 'ticket' | 'referral'>): string | null {
  return row.ticket?.repairNumber ?? (row.referral ? (row.referral.workOrderNumber ?? 'VMMS fuel anomaly') : null);
}

/** The last error as people read it: "409 INVALID_REPAIR_EVENT", "TimeoutError", or null. */
export function lastErrorText(row: Pick<DeliveryRow, 'lastStatusCode' | 'lastError'>): string | null {
  if (row.lastStatusCode && row.lastError) return `${row.lastStatusCode} ${row.lastError}`;
  if (row.lastStatusCode) return String(row.lastStatusCode);
  return row.lastError;
}

// Spec 0045: the Deliveries table's words

/** The message and where it went: "Repair event to VMMS", "Notification email". */
export function deliveryTitle({ kind, target }: Pick<DeliveryRow, 'kind' | 'target'>): string {
  return `${DELIVERY_KIND_LABEL[kind]} ${deliveryDestination(target)}`.trim();
}

type Answered = Pick<DeliveryRow, 'target' | 'status' | 'attempts' | 'lastStatusCode'>;

/** The last answer in plain words; empty for a sent message or one not tried yet. */
export function lastAnswer({ target, status, attempts, lastStatusCode: code }: Answered): string {
  if (status === 'SENT' || attempts === 0) return '';
  if (target === 'EMAIL') return 'The email didn’t go out';
  if (target === 'PUSH') return 'The notification didn’t go out';
  if (code === 404) return `${target} can’t receive this yet`;
  if (code === 401 || code === 403) return `${target} didn’t let VRMS in`;
  if (code && code >= 400 && code < 500) return `${target} refused this change`;
  return `${target} is not answering`;
}

export const deliveryResult = (row: Pick<DeliveryItem, 'status' | 'waitingBehind'>) =>
  row.waitingBehind ? 'Waiting' : DELIVERY_STATUS_LABEL[row.status];

export const DELIVERY_SECTIONS: { label: string; statuses: DeliveryStatus[] }[] = [
  { label: 'Needs you', statuses: ['FAILED'] },
  { label: 'Still sending', statuses: ['PENDING'] },
  { label: 'Done', statuses: ['SENT', 'DISMISSED'] },
];
