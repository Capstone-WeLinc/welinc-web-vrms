import type { CellValue, ColumnType, ReportGroup, ReportInfo } from '@/lib/api/reportsApi';

// Spec 0041, AC-2 and AC-44 to AC-47: the pure rules of the /reports landing.

export const GROUPS: ReportGroup[] = ['Daily operations', 'Repairs', 'Costs', 'People'];

export type View = 'all' | 'favorites' | 'exports' | ReportGroup;

export const PDF_ROW_CAP = 2000;
export const EXPORT_ROW_CAP = 100_000;

/** AC-46: at most four columns per report; the server drops the ones the caller may not see. */
export const SAMPLE_COLUMNS: Record<string, string[]> = {
  'active-repairs': ['plate', 'status', 'daysInShop', 'dueState'],
  'overdue-tickets': ['plate', 'priority', 'daysOverdue', 'mechanics'],
  'repair-tickets': ['ticketId', 'plate', 'status', 'total'],
  'completed-repairs': ['ticketId', 'plate', 'turnaroundDays', 'dueResult'],
  'repairs-per-vehicle': ['plate', 'repairs', 'repeatRepairs', 'totalCost'],
  'repair-costs': ['period', 'tickets', 'total', 'change'],
  'outsourced-repairs': ['jobOrder', 'shop', 'daysAtShop', 'dueResult'],
  'mechanic-workload': ['mechanic', 'openNow', 'closed', 'onTimePercent'],
};

export const DATE_BASIS: Record<ReportInfo['dateBasis'], string> = {
  none: 'Right now',
  created: 'By created date',
  closed: 'By closed date',
  due: 'By due date',
  sent: 'By sent date',
};

/** AC-17: what an empty result says. */
export function emptyText(key: string): string {
  if (key === 'overdue-tickets') return 'Nothing overdue. Every open ticket is on track.';
  if (key === 'active-repairs') return 'No trucks in the shop right now.';
  return 'No rows match these filters';
}

/** AC-47: by name and description, ignoring case. */
export function searchReports<T extends { title: string; description: string }>(reports: T[], search: string): T[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return reports;
  return reports.filter((r) => `${r.title} ${r.description}`.toLowerCase().includes(needle));
}

export function inView(reports: ReportInfo[], view: View, favorites: string[]): ReportInfo[] {
  if (view === 'all') return reports;
  if (view === 'favorites') return reports.filter((r) => favorites.includes(r.key));
  return reports.filter((r) => r.group === view);
}

const number = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 });
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

/** A number, peso, percent or date cell as text; codes read as words. */
export function formatCell(value: CellValue, type: ColumnType): string {
  if (value === null || value === '') return '';
  if (type === 'peso') return peso.format(Number(value));
  if (type === 'percent') return `${number.format(Number(value))}%`;
  if (type === 'int' || type === 'decimal') return number.format(Number(value));
  if (type === 'date' || type === 'datetime') return day.format(new Date(value));
  return String(value);
}

/** AC-21 and AC-22: why a format can't be chosen for this many rows, or null. */
export function exportBlocked(format: 'csv' | 'xlsx' | 'pdf', rows: number): string | null {
  if (rows > EXPORT_ROW_CAP) return 'Narrow the filters: exports hold up to 100,000 rows';
  if (format === 'pdf' && rows > PDF_ROW_CAP) {
    return `PDF holds up to 2,000 rows. Use Excel for these ${rows.toLocaleString('en-US')} rows`;
  }
  return null;
}

const FAILURES: Record<string, string> = {
  PDF_TOO_MANY_ROWS: 'Too many rows for PDF',
  EXPORT_TOO_LARGE: 'Over 100,000 rows',
  EXPORT_BUSY: 'Other exports were running',
  ABORTED: 'The download was interrupted',
};

/** Why an export failed, or null when it worked. */
export function failureReason(outcome: string): string | null {
  if (outcome === 'ok') return null;
  return FAILURES[outcome.replace('failed: ', '')] ?? 'The export failed';
}
