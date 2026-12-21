import { systemLabel } from '../../../lib/systemLabel';
import { statusLabel } from '../../../components/shared/statusLabels';
import { formatPeso } from '../../../lib/utils/format';
import type { AuditSource, AuditSummary, AuditValue } from '../../../lib/api/auditApi';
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

/** "A person in VRMS", "VRMS, automatic", "VMMMS", "BMS". */
export const sourceLabel = (source: AuditSource) =>
  source === 'PERSON' ? 'A person in VRMS' : source === 'SYSTEM' ? 'VRMS, automatic' : systemLabel(source);

const garageList = (value: AuditValue | null) => (value?.value ? value.value.split(', ') : []);
const joined = (names: string[]) =>
  names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

/** The "What it means" lines under a Garages changed row. */
export function garageMeaning(who: string, before: AuditValue | null, after: AuditValue | null): string {
  const was = garageList(before);
  const now = garageList(after);
  if (now.length === 0) return `${who} has no garage now, so no garage's tickets show for them.`;
  const added = now.filter((name) => !was.includes(name));
  const removed = was.filter((name) => !now.includes(name));
  const lines: string[] = [];
  if (added.length) {
    const kept = was.filter((name) => now.includes(name));
    const also = kept.length ? `, as well as ${joined(kept)}` : '';
    lines.push(`${who} now handles ${joined(added)} tickets${also}. What they can do there comes from their role.`);
  }
  if (removed.length) lines.push(`${who} no longer handles ${joined(removed)} tickets.`);
  return lines.join(' ');
}
