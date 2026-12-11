import api from './axios';

// Spec 0041: the report engine at /vrms/reports. The server applies every right, so a report or
// column that is missing here is one the caller may not see.

// Spec 0049, AC-24: `duration` is whole minutes, read as days and hours
export type ColumnType = 'text' | 'date' | 'datetime' | 'peso' | 'int' | 'decimal' | 'percent' | 'plate' | 'status' | 'priority' | 'duration';
export type ReportGroup = 'Daily operations' | 'Repairs' | 'Costs' | 'People';
export type CellValue = string | number | null;
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export interface ReportInfo {
  key: string;
  title: string;
  description: string;
  group: ReportGroup;
  dateBasis: 'created' | 'closed' | 'due' | 'sent' | 'started' | 'none';
  frequencies: Frequency[];
  /** The filters the report supports, in the spec's order (absent from an older backend) */
  filters?: string[];
  /** Every column the caller may see, in the default order */
  columns?: { id: string; label: string; type: ColumnType; default: boolean; sortable: boolean }[];
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  summary?: { id: string; label: string; type: ColumnType }[];
  /** When a schedule made now would first send, per frequency (absent from an older backend) */
  nextRuns?: Partial<Record<Frequency, string>>;
}

export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface SavedReport {
  id: string;
  name: string;
  description: string | null;
  reportKey: string;
  reportTitle: string;
  ownerName: string;
  mine: boolean;
  shared: boolean;
  updatedAt: string;
  canEdit: boolean;
}

export interface Subscription {
  id: string;
  reportKey: string;
  savedReportId: string | null;
  name: string;
  frequency: Frequency;
  frequencies: Frequency[];
  /** In words, without the period; empty when there are none */
  filters: string;
  skipWhenEmpty: boolean;
  /** QA Dec 2026: the schedule's own days (0 Sunday to 6 Saturday; empty is the default) */
  days?: number[];
  /** MONTHLY: 1 to 28, or -1 for the last day; null is the 1st */
  monthDay?: number | null;
  /** HH:MM, Manila time: when it goes out, the default included */
  sendTime?: string;
  /** True when sendTime is the schedule's own, not the reports setting */
  customTime?: boolean;
  nextRunAt: string;
  pausedReason: 'NO_ACCESS' | 'DEACTIVATED' | null;
}

export interface SummaryTile {
  id: string;
  label: string;
  type: ColumnType;
  value: CellValue;
  /** Optional until the backend sends it: the filter a caption tile sets when clicked */
  drill?: { filter: string; value: string } | null;
  /** The counts behind a percent, without the repairs that have no due date */
  ratio?: { count: number; of: number };
}

export interface ReportPreview {
  key?: string;
  columns: { id: string; label: string; type: ColumnType }[];
  /** How many columns the caller's role may not see (costs) */
  hiddenForRole?: number;
  /** Unknown columns and filters named in the request (AC-34) */
  ignored?: { columns: string[]; filters: string[] };
  sort?: { key: string; dir: 'asc' | 'desc' };
  /** `ticketUuid` is not a column: the ticket a row links to, on the reports that have one */
  rows: Record<string, CellValue>[];
  total: number;
  page?: number;
  limit?: number;
  summary: SummaryTile[];
  /** Only Repair costs has one */
  totalsRow?: Record<string, CellValue> | null;
  /** Spec 0049, AC-24: a small table under the summary strip, on a report that has one (Holds) */
  breakdown?: ReportBreakdown;
}

export interface ReportBreakdown {
  title: string;
  columns: { id: string; label: string; type: ColumnType }[];
  rows: Record<string, CellValue>[];
}

export interface RecentExport {
  id: string;
  reportKey: string;
  title: string;
  format: ExportFormat;
  rows: number | null;
  /** "ok" or "failed: <code>" */
  outcome: string;
  createdAt: string;
  /** Null when it can't be run again (AC-45) */
  query: string | null;
}

export const getReportCatalog = async () => (await api.get<ReportInfo[]>('/vrms/reports/catalog')).data;

export const getReportPreview = async (key: string, params: Record<string, string>) =>
  (await api.get<ReportPreview>(`/vrms/reports/${key}`, { params })).data;

/** Who has closed tickets the caller may read, for the "Verified by" filter. */
export const getReportVerifiers = async () => (await api.get<{ id: string; name: string }[]>('/vrms/reports/verifiers', { quiet: true })).data;

export const getFavoriteReports = async () => (await api.get<string[]>('/vrms/reports/favorites')).data;

export const setFavoriteReport = async (key: string, on: boolean) => {
  await api.request({ method: on ? 'PUT' : 'DELETE', url: `/vrms/reports/favorites/${key}` });
};

export const getRecentExports = async () => (await api.get<RecentExport[]>('/vrms/reports/exports')).data;

/** The file as a blob, with the server's name for it when the browser lets us read the header. */
export async function fetchReportFile(key: string, format: ExportFormat, query = '') {
  const params = new URLSearchParams(query);
  params.set('format', format);
  const response = await api.get<Blob>(`/vrms/reports/${key}/export?${params}`, { responseType: 'blob' });
  const named = /filename="([^"]+)"/.exec(String(response.headers['content-disposition'] ?? ''));
  return { blob: response.data, fileName: named?.[1] ?? `vrms_${key}.${format}` };
}

export const getSavedReports = async () => (await api.get<SavedReport[]>('/vrms/reports/saved')).data;

export interface SavedQuery {
  filters: Record<string, string>;
  columns: string[];
  sort: { column: string; dir: 'asc' | 'desc' };
}

/** A saved report opened: its summary, its query, and what the report no longer offers. */
export interface SavedReportView extends SavedReport, SavedQuery {
  hiddenForRole?: number;
  ignored?: { columns: string[]; filters: string[] };
}

export const getSavedReport = async (id: string) => (await api.get<SavedReportView>(`/vrms/reports/saved/${id}`)).data;

export const createSavedReport = async (body: SavedQuery & { reportKey: string; name: string; description?: string | null; shared?: boolean }) =>
  (await api.post<SavedReport>('/vrms/reports/saved', body, { quiet: true })).data;

export const updateSavedReport = async (
  id: string,
  change: Partial<SavedQuery> & { lastUpdatedAt: string; name?: string; description?: string | null; shared?: boolean },
) => (await api.patch<SavedReport>(`/vrms/reports/saved/${id}`, change)).data;

export const copySavedReport = async (id: string) => (await api.post<SavedReport>(`/vrms/reports/saved/${id}/copy`, {})).data;

export const deleteSavedReport = async (id: string) => {
  await api.delete(`/vrms/reports/saved/${id}`);
};

export const getSubscriptions = async () => (await api.get<Subscription[]>('/vrms/reports/subscriptions')).data;

/** QA Dec 2026: a schedule's own days and time; each left out keeps the cadence's default */
export interface ScheduleFields {
  days?: number[];
  monthDay?: number | null;
  sendTime?: string | null;
}

export const subscribeToReport = async (
  body: { reportKey?: string; savedReportId?: string; filters?: Record<string, string>; frequency: Frequency; skipWhenEmpty: boolean } & ScheduleFields,
) => (await api.post<Subscription>('/vrms/reports/subscriptions', body)).data;

export const updateSubscription = async (id: string, change: { frequency?: Frequency; skipWhenEmpty?: boolean } & ScheduleFields) =>
  (await api.patch<Subscription>(`/vrms/reports/subscriptions/${id}`, change)).data;

export const unsubscribe = async (id: string) => {
  await api.delete(`/vrms/reports/subscriptions/${id}`);
};
