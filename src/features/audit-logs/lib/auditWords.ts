import { statusLabel } from '../../../components/shared/statusLabels';
import { formatPeso } from '../../../lib/utils/format';
import type { AuditSummary, AuditValue } from '../../../lib/api/auditApi';
import { addDays, AUDIT_PERIODS, manilaDateTime, type AuditFilterState } from './auditQuery';

// Spec 0045: one change value in plain words.

export function valueString(value: AuditValue): string {
  if (value.kind === 'money') return formatPeso(Number(value.value));
  if (value.kind === 'datetime') return manilaDateTime(value.value);
  if (value.kind === 'status') return statusLabel(value.value);
  return value.value;
}

/** A row's change as one sentence, for tooltips. */
export function summaryString({ lead, before, after, more }: AuditSummary): string {
  const change = after ? `: ${before ? `${valueString(before)} to ` : ''}${valueString(after)}` : '';
  return `${lead}${change}${more ? ` +${more} more` : ''}`;
}

/** "Last 7 days", or the custom days with the last one included. */
export function dateLabel({ period, from, to }: Pick<AuditFilterState, 'period' | 'from' | 'to'>): string {
  if (period === 'custom') return `${from} to ${addDays(to, -1)}`;
  return AUDIT_PERIODS.find((p) => p.value === period)!.label;
}
