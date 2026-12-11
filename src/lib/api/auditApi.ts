import api from './axios';

// Spec 0045: the `/vrms/audit-log` routes. The server groups runs and words every change; the web
// only draws what it gets.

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

/** The filters as the routes name them (`apiParams`). */
export type AuditQuery = Record<string, string | undefined>;

export async function getAuditLog(params: AuditQuery & { cursor?: string }) {
  const response = await api.get<AuditPage>('/vrms/audit-log', { params });
  return response.data;
}

export async function getAuditRow(id: string) {
  const response = await api.get<AuditRowDetail>(`/vrms/audit-log/${encodeURIComponent(id)}`);
  return response.data;
}

/** QA: how many changes a query matches, for the Export menu (the first page's total). */
export async function countAuditRows(params: AuditQuery) {
  const response = await api.get<AuditPage>('/vrms/audit-log', { params: { ...params, limit: 1 }, quiet: true });
  return response.data.total ?? 0;
}

export async function getAuditChoices(garageId: string | undefined) {
  const response = await api.get<AuditChoices>('/vrms/audit-log/choices', { params: { garageId } });
  return response.data;
}

export async function fetchAuditFile(params: AuditQuery) {
  const response = await api.get<Blob>('/vrms/audit-log/export', { params, responseType: 'blob' });
  const named = /filename="([^"]+)"/.exec(String(response.headers['content-disposition'] ?? ''));
  return { blob: response.data, fileName: named?.[1] ?? `audit-log.${params.format === 'pdf' ? 'pdf' : 'csv'}` };
}
