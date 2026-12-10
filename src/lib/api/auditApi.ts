import api from './axios';
import type { AuditActor, AuditEvent } from '../../types';

export interface AuditEventParams {
  /** One stored action, such as `STATUS_CHANGE`. */
  type?: string;
  /** Comma separated categories, such as `REPORTS` (spec 0041, AC-26). */
  categories?: string;
  /** A VRMS user id from `getAuditActors()`. */
  actorId?: string;
  /** ISO instant, inclusive. */
  from?: string;
  /** ISO instant, exclusive. */
  to?: string;
  /** Partial repair number; the server ignores it under 2 characters. */
  repairNumber?: string;
  /** One ticket's events, for the repair detail Activity section. */
  ticketId?: string;
  /** `nextCursor` from the previous page. Send the same filters with it. */
  cursor?: string;
  limit?: number;
}

export async function getAuditEvents(params: AuditEventParams = {}): Promise<{ data: AuditEvent[]; nextCursor: string | null }> {
  const response = await api.get<{ data: AuditEvent[]; nextCursor: string | null }>('/vrms/repairs/audit-logs', { params });
  return response.data;
}

export async function getAuditActors(): Promise<AuditActor[]> {
  const response = await api.get<AuditActor[]>('/vrms/repairs/audit-logs/actors');
  return response.data;
}

// Spec 0045: the answer shapes of the `/vrms/audit-log` routes. The server groups runs and words
// every change; the web only draws what it gets.

export type AuditValueKind = 'text' | 'status' | 'money' | 'code' | 'datetime';
/** `status` holds the raw code, `money` "4850.00", `datetime` an ISO instant, `text` finished words. */
export type AuditValue = { kind: AuditValueKind; value: string };

export type AuditSource = 'PERSON' | 'SYSTEM' | 'VMMS' | 'BMS';
export type AuditTone = 'strong' | 'flag' | 'quiet';

export interface AuditSummary {
  lead: string;
  tone: AuditTone;
  before: AuditValue | null;
  after: AuditValue | null;
  more: number;
}

export interface AuditRow {
  /** For a run, its newest row. */
  id: string;
  type: string;
  at: string;
  title: string;
  actor: { source: AuditSource; id: string | null; name: string; email: string | null; role: string | null };
  summary: AuditSummary;
  /** 1, or the size of the run. */
  count: number;
  ticket: { id: string; repairNumber: string } | null;
  truck: { id: string; plate: string; model: string } | null;
  /** The ticket's garage today, not at the time of the change. */
  garage: { id: string; name: string } | null;
  note: string | null;
}

export interface AuditRowDetail extends AuditRow {
  fields: { label: string; before: AuditValue | null; after: AuditValue | null }[];
  /** A run's rows, oldest first; else empty. */
  items: { id: string; at: string; text: string }[];
  nearby: { id: string; at: string; summary: AuditSummary }[];
  about: string | null;
  movedFrom: { garage: string; at: string } | null;
}

export interface AuditChoices {
  people: { id: string; name: string; role: string | null }[];
  roles: string[];
  trucks: { id: string; plate: string; model: string }[];
  changes: { category: string; label: string; types: { type: string; label: string }[] }[];
  worthChecking: string[];
  fields: { key: string; label: string }[];
}

export interface AuditPage {
  data: AuditRow[];
  nextCursor: string | null;
  /** Null when a cursor was sent. */
  total: number | null;
}
