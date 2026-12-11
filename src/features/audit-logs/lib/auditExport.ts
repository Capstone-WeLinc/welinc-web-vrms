import type { AuditQuery } from '../../../lib/api/auditApi';

// QA: the audit log's Export menu. Pure, so it tests without a browser.

export type AuditExportFormat = 'csv' | 'pdf';
export type AuditExportScope = 'filtered' | 'range';

export const FORMAT_CHOICES: { value: AuditExportFormat; label: string; help: string }[] = [
  { value: 'csv', label: 'CSV', help: 'For Excel or working with the data.' },
  { value: 'pdf', label: 'PDF', help: 'For printing or sharing. Up to 2,000 changes.' },
];

export const SCOPE_CHOICES: { value: AuditExportScope; label: string }[] = [
  { value: 'filtered', label: 'Only what’s filtered' },
  { value: 'range', label: 'Everything in this date range' },
];

/** The servers' limits (`EXPORT_ROW_CAP`, `PDF_ROW_CAP`). */
export const EXPORT_MAX_ROWS = 100_000;
export const PDF_MAX_ROWS = 2_000;

/** What the export sends: every filter, or only the dates and the garage. */
export function exportParams(scope: AuditExportScope, filtered: AuditQuery, format: AuditExportFormat): AuditQuery {
  const base = scope === 'filtered' ? filtered : { from: filtered.from, to: filtered.to, garageId: filtered.garageId };
  return { ...base, format };
}

/** True when the filters narrow more than the dates and the garage, so the two scopes differ. */
export function hasNarrowing(filtered: AuditQuery): boolean {
  return Object.entries(filtered).some(([key, value]) => !!value && !['from', 'to', 'garageId'].includes(key));
}

/** Why Export is off for this count and format, in words; null when it can go. */
export function exportBlocked(rows: number | null, format: AuditExportFormat): string | null {
  if (rows === null) return null;
  if (rows === 0) return 'Nothing to export.';
  if (rows > EXPORT_MAX_ROWS) return 'Exports hold up to 100,000 changes. Narrow the dates or filters.';
  if (format === 'pdf' && rows > PDF_MAX_ROWS) return 'A PDF holds up to 2,000 changes. Pick CSV, or narrow the filters.';
  return null;
}

export function rowsWords(rows: number): string {
  return `${rows.toLocaleString('en-US')} ${rows === 1 ? 'change' : 'changes'}`;
}
