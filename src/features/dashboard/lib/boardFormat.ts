// Spec 0047 text rules. Every helper takes `now` so a label never changes without new data or a tick.
import { dayKey, formatShortDate } from '../../../lib/utils/format';
import type { DashboardSection, DashboardSectionError } from '../../../types/dashboard';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function isSectionError(section: DashboardSection<object>): section is DashboardSectionError {
  return 'error' in section;
}

/** AC-9: "Just now", "35 min", "45 h", then "2 days" (shown in red). */
export function ageLabel(since: string, now: number): { text: string; old: boolean } {
  const ms = Math.max(0, now - Date.parse(since));
  if (ms < 5 * MINUTE) return { text: 'Just now', old: false };
  if (ms < HOUR) return { text: `${Math.floor(ms / MINUTE)} min`, old: false };
  if (ms < 48 * HOUR) return { text: `${Math.floor(ms / HOUR)} h`, old: false };
  return { text: `${Math.floor(ms / DAY)} days`, old: true };
}

/** "Today", "Tomorrow" or "Dec 10" for a due date; `late` once it is past. */
export function dueDay(dueAt: string | null, now: number): { text: string; late: boolean } | null {
  if (!dueAt) return null;
  const late = Date.parse(dueAt) < now;
  const key = dayKey(dueAt);
  if (key === dayKey(new Date(now))) return { text: 'Today', late };
  if (key === dayKey(new Date(now + DAY))) return { text: 'Tomorrow', late };
  return { text: formatShortDate(dueAt, new Date(now)), late };
}

const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', weekday: 'short' });

/** "Today", else the weekday ("Mon"): for trucks signed off since Monday. */
export function weekdayLabel(at: string, now: number): string {
  return dayKey(at) === dayKey(new Date(now)) ? 'Today' : WEEKDAY.format(new Date(at));
}

/** A `YYYY-MM-DD` Manila day as its weekday, read at noon so the zone can't move it. */
export function weekdayOf(day: string): string {
  return WEEKDAY.format(new Date(`${day}T12:00:00+08:00`));
}

/** "9 h 24 m" (AC-21). */
export function hoursMinutes(minutes: number): string {
  return `${Math.floor(minutes / 60)} h ${String(Math.floor(minutes % 60)).padStart(2, '0')} m`;
}

/** "1:42:00" for the running clock. */
export function clockText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(seconds / 3600)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}

/** AC-17: the line above the chart. */
export function flowLine(days: { cameIn: number; finished: number }[]): string {
  const gap = days.reduce((sum, d) => sum + d.cameIn - d.finished, 0);
  if (gap === 0) return `Last ${days.length} days: as many finished as came in`;
  return gap > 0
    ? `Last ${days.length} days: ${gap} more came in than finished`
    : `Last ${days.length} days: ${-gap} more finished than came in`;
}
