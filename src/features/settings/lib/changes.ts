import type { HistoryChange, Setting } from '../../../lib/api/settingsApi';
import { dayKey, formatDayHeading } from '../../../lib/utils/format';
import { formatAmount, minutesToClock } from './thresholds';

// Spec 0012, AC-26: how a change row reads. Permission changes left this history with the
// matrix editor (suite spec 0013, AC-30); they are in the portal's Permissions view.

export const HISTORY_PAGE_SIZE = 20;
export const RECENT_COUNT = 3;
/** A longer note, or one with a line break, starts clamped to two lines with Show more. */
export const NOTE_PREVIEW = 160;

export function isLongNote(note: string): boolean {
  return note.length > NOTE_PREVIEW || note.includes('\n');
}

/** Each value setting's unit, so a change row reads `365 days`, not `365`. */
export function unitsByKey(settings: Setting[]): Record<string, string> {
  return Object.fromEntries(settings.filter((s) => s.kind === 'value' && s.unit).map((s) => [s.key, s.unit as string]));
}

/** Setting keys stored as minutes after midnight, so change rows show `HH:MM` instead of raw minutes. */
export function timeKeysOf(settings: Setting[]): ReadonlySet<string> {
  return new Set(settings.filter((s) => s.type === 'time').map((s) => s.key));
}

/** A null actor is System. */
export function actorLabel(actor: HistoryChange['actor']): string {
  return actor?.name ?? actor?.email ?? 'System';
}

const LOOKUP_ACTION_WORD: Partial<Record<NonNullable<HistoryChange['action']>, string>> = {
  CREATE: 'Added',
  RENAME: 'Renamed',
  DEACTIVATE: 'Deactivated',
  REACTIVATE: 'Reactivated',
  UPDATE: 'Changed',
  DELETE: 'Removed',
};

/** A lookup row: a rename shows the old and new name, anything else the state before and after (spec 0016, AC-20). */
function lookupSides(change: HistoryChange): { before: string; after: string } {
  const name = (value: HistoryChange['before']) => (value && typeof value === 'object' ? value.name : '');
  switch (change.action) {
    case 'RENAME':
      return { before: name(change.before), after: name(change.after) };
    case 'DEACTIVATE':
      return { before: 'Active', after: 'Inactive' };
    case 'REACTIVATE':
      return { before: 'Inactive', after: 'Active' };
    case 'DELETE':
      return { before: 'In the list', after: 'Removed' };
    case 'UPDATE': {
      // The fields show as their own lines (changeFields); this is for a row that sent none
      return { before: 'Before', after: 'After' };
    }
    default:
      return { before: 'Not in the list', after: 'Active' };
  }
}

function sideLabel(change: HistoryChange, side: 'before' | 'after', unit: string | undefined, isTime: boolean): string {
  const value = change[side];
  // A reset stores the default it went back to, so the row names it
  if (side === 'after' && change.action === 'RESET') {
    return value === null ? 'Default' : `${sideLabel({ ...change, action: 'SET' }, side, unit, isTime)} (default)`;
  }
  if (value === null) return side === 'before' ? 'Added' : 'Removed';
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'number') return isTime ? minutesToClock(value) : formatAmount(value, unit);
  return String(value);
}

/** What the row shows for the value before and after, with the setting's unit (or HH:MM for `time` keys) when known. */
export function changeSides(change: HistoryChange, unit?: string, isTime = false): { before: string; after: string } {
  if (change.kind === 'lookup') return lookupSides(change);
  return { before: sideLabel(change, 'before', unit, isTime), after: sideLabel(change, 'after', unit, isTime) };
}

/**
 * The row's label. A key gone from the catalog comes back labelled with the key itself, so it
 * reads as removed with the key in brackets.
 */
export function changeWhat(change: HistoryChange): string {
  const label = change.label === change.key ? `Removed setting (${change.key})` : change.label;
  const word = change.kind === 'lookup' && change.action ? LOOKUP_ACTION_WORD[change.action] : undefined;
  return word ? `${label} (${word})` : label;
}

/**
 * An issue category, component or search word edit: one line per field that changed ("Fix time
 * (hours): 4 → 8"), shown in place of the single before and after. Null for every other row.
 */
export function changeFields(change: HistoryChange): { label: string; before: string; after: string }[] | null {
  if (change.kind !== 'lookup' || change.action !== 'UPDATE' || !change.changes?.length) return null;
  return change.changes.map((c) => ({ label: c.label, before: c.before ?? 'None', after: c.after ?? 'None' }));
}

export type ChangeDay = { key: string; label: string; changes: HistoryChange[] };

/** Rows (already newest first) under one heading per Manila day. */
export function changesByDay(changes: HistoryChange[], now: Date = new Date()): ChangeDay[] {
  const days: ChangeDay[] = [];
  for (const change of changes) {
    const key = dayKey(change.createdAt);
    const last = days[days.length - 1];
    if (last?.key === key) last.changes.push(change);
    else days.push({ key, label: formatDayHeading(change.createdAt, now), changes: [change] });
  }
  return days;
}
