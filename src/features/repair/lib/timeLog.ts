import { dayKey, formatClockTime, formatReadableDate, formatShortDate } from '../../../lib/utils/format';
import type { TicketTimeEntry, TicketTimeEntryMarks, TicketTimeLog, VerifyIssueChecks } from '../../../types';

/** Spec 0039, AC-31: "1 h 05 m", "35 m", "4 h" (screens say hours and minutes, never decimals). */
export function formatLogged(seconds: number): string {
  const total = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')} m`;
}

/** Converts hours (`4.25`) from `verifyChecks.issues[]` into seconds (`15300`) for `formatLogged`. */
export function hoursToSeconds(hours: number): number {
  return Math.max(0, Math.round(hours * 3600));
}

/**
 * Seconds on a clock now: `baseSeconds` already includes any running time up to `asOf`,
 * so while running we add only the browser time elapsed since `loadedAt` (never subtracting server timestamps).
 */
export function liveSeconds(baseSeconds: number, running: boolean, loadedAt: number, now: number): number {
  if (!running || loadedAt <= 0) return baseSeconds;
  return baseSeconds + Math.max(0, (now - loadedAt) / 1000);
}

/** Derives the viewer's clock bar state from `timeLog`; null when `timeLog` is absent or `can.clock` is false. */
export function myClockState(timeLog: TicketTimeLog | undefined, loadedAt: number, now: number) {
  if (!timeLog || !timeLog.can.clock) return null;
  const running = timeLog.myRunningEntryId != null;
  const me = timeLog.totals.perPerson.find((p) => p.isMe);
  const runningEntry = running ? timeLog.entries.find((e) => e.id === timeLog.myRunningEntryId) : undefined;
  const runningSince = running ? (me?.runningSince ?? runningEntry?.startedAt ?? null) : null;
  return {
    running,
    runningEntryId: timeLog.myRunningEntryId,
    seconds: liveSeconds(timeLog.mineSeconds, running, loadedAt, now),
    runningSince,
  };
}

/**
 * Spec 0039, AC-25: bar geometry for an issue in `ThingsToLookAt`.
 * Draws no bar when there is no usual time (`usualHours` missing or <= 0) or no `loggedHours`.
 */
export function issueHoursBar(
  checks: Pick<VerifyIssueChecks, 'loggedHours' | 'usualHours'> | null | undefined,
): { widthPercent: number; over: boolean } | null {
  if (!checks || checks.loggedHours == null || checks.usualHours == null || checks.usualHours <= 0) return null;
  const full = checks.usualHours * 2;
  const widthPercent = Math.min(100, Math.max(0, (checks.loggedHours / full) * 100));
  return {
    widthPercent,
    over: checks.loggedHours > checks.usualHours * 1.5,
  };
}

/**
 * Spec 0039, AC-25: "Logged 4 h 15 m, usual 2 h 30 m, typed 4 h 15 m".
 * Leaves out "usual" when there is no usual time and "typed" when no hours were entered; null when `loggedHours` is absent.
 */
export function issueHoursLine(
  checks: Pick<VerifyIssueChecks, 'loggedHours' | 'usualHours' | 'enteredHours'> | null | undefined,
): string | null {
  if (!checks || checks.loggedHours == null) return null;
  const parts = [`Logged ${formatLogged(hoursToSeconds(checks.loggedHours))}`];
  if (checks.usualHours != null && checks.usualHours > 0) {
    parts.push(`usual ${formatLogged(hoursToSeconds(checks.usualHours))}`);
  }
  if (checks.enteredHours != null) {
    parts.push(`typed ${formatLogged(hoursToSeconds(checks.enteredHours))}`);
  }
  return parts.join(', ');
}

/** Extra status-patch fields: sends `clockSource: 'WEB'` ONLY when the ticket already has `timeLog` (safe against older backends). */
export function statusClockExtras(timeLog: TicketTimeLog | undefined): { clockSource?: 'WEB' } {
  return timeLog ? { clockSource: 'WEB' } : {};
}

/** Formats an entry's start and end in Manila time: "10:55 to 11:58" or "10:55, running". */
export function formatEntrySpan(entry: Pick<TicketTimeEntry, 'startedAt' | 'endedAt' | 'marks'>): string {
  const start = formatClockTime(entry.startedAt);
  if (!entry.endedAt) {
    return entry.marks.removed ? start : `${start}, running`;
  }
  const end = formatClockTime(entry.endedAt);
  if (dayKey(entry.startedAt) !== dayKey(entry.endedAt)) {
    return `${start} to ${formatShortDate(entry.endedAt)} ${end}`;
  }
  return `${start} to ${end}`;
}

/**
 * An entry's length for showing beside its span. A finished one counts whole clock minutes, so
 * "08:00 to 08:10" reads 10 m even when hidden seconds would round it to 11.
 */
export function entryShownSeconds(entry: Pick<TicketTimeEntry, 'startedAt' | 'endedAt' | 'seconds'>): number {
  if (!entry.endedAt) return entry.seconds;
  const minute = (iso: string) => Math.floor(Date.parse(iso) / 60_000);
  return (minute(entry.endedAt) - minute(entry.startedAt)) * 60;
}

/** Plain words for an entry's non-removal marks, joined with commas on screen. */
export function entryMarkLabels(marks: TicketTimeEntryMarks): string[] {
  const labels: string[] = [];
  if (marks.web) labels.push('Web');
  if (marks.offline) labels.push('Offline');
  if (marks.adjusted) labels.push('Adjusted');
  if (marks.backdated) labels.push('Added late');
  if (marks.autoStoppedAt) labels.push(`Stopped by itself at ${formatClockTime(marks.autoStoppedAt)}`);
  if (marks.corrected) labels.push(`Corrected by ${marks.corrected.byName}`);
  return labels;
}

/** Removal line for a struck-through entry, or null when the entry is active. */
export function entryRemovedLabel(marks: TicketTimeEntryMarks): string | null {
  if (!marks.removed) return null;
  return `Removed by ${marks.removed.byName}: ${marks.removed.reason}`;
}

export interface TimeEntryDayGroup {
  day: string;
  heading: string;
  entries: TicketTimeEntry[];
}

/** Sorts entries newest first and groups them by Manila calendar day with a readable heading. */
export function groupEntriesByDay(entries: TicketTimeEntry[]): TimeEntryDayGroup[] {
  const sorted = [...entries].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
  const groups = new Map<string, TimeEntryDayGroup>();
  for (const entry of sorted) {
    const day = dayKey(entry.startedAt);
    const existing = groups.get(day);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(day, { day, heading: formatReadableDate(entry.startedAt), entries: [entry] });
    }
  }
  return [...groups.values()];
}
