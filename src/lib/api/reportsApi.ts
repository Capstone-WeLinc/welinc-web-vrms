import api from './axios';

// Spec 0041: the report engine at /vrms/reports. The server applies every right, so a report or
// column that is missing here is one the caller may not see.

export type ColumnType = 'text' | 'date' | 'datetime' | 'peso' | 'int' | 'decimal' | 'percent' | 'plate' | 'status' | 'priority';
export type ReportGroup = 'Daily operations' | 'Repairs' | 'Costs' | 'People';
export type CellValue = string | number | null;
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';

export interface ReportInfo {
  key: string;
  title: string;
  description: string;
  group: ReportGroup;
  dateBasis: 'created' | 'closed' | 'due' | 'sent' | 'none';
}

export interface ReportPreview {
  columns: { id: string; label: string; type: ColumnType }[];
  rows: Record<string, CellValue>[];
  total: number;
  summary: { id: string; label: string; type: ColumnType; value: CellValue }[];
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
