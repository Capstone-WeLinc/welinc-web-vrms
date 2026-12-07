import type { TicketTimeLog, VerifyIssueChecks } from '../../../types';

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
