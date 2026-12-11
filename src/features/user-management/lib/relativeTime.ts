import { dayKey, formatClockTime, formatReadableDate, formatShortDate } from '../../../lib/utils/format';

// Spec 0050, AC-13: activity times ("since", "last job done", "Last active") and status dates,
// in Asia/Manila (midnight there is the day boundary), built on the app's date helpers.

const WEEKDAY = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', weekday: 'short' });

/** Whole Manila calendar days from `value` to `now` (0 is the same day). */
function daysAgo(value: Date, now: Date) {
  return Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(value))) / 86_400_000);
}

/**
 * "Today 08:10", "Yesterday 16:40", a weekday and time ("Wed 15:30") within the last 6 days, else
 * "Nov 30" ("Nov 30, 2025" in another year). A bad value gives ''.
 */
export function formatWhen(value: string | Date, now: Date = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const days = daysAgo(date, now);
  const time = formatClockTime(date);
  if (days <= 0 && days > -1) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  if (days >= 2 && days <= 6) return `${WEEKDAY.format(date)} ${time}`;
  return formatShortDate(date, now);
}

/** Status dates are always absolute with the year: "Nov 12, 2026". A bad value gives ''. */
export function formatStatusDate(value: string | Date) {
  const text = formatReadableDate(value);
  return text === '—' ? '' : text;
}

/** "Deactivated Nov 12, 2026" or "Deleted Dec 1, 2026"; the date is left out when unknown. */
export function statusText(status: 'INACTIVE' | 'DELETED', changedAt: string | null | undefined) {
  const word = status === 'DELETED' ? 'Deleted' : 'Deactivated';
  const date = changedAt ? formatStatusDate(changedAt) : '';
  return date ? `${word} ${date}` : word;
}

/** A due date in a ticket row: "Dec 12", with the year when not this year (no time). */
export function formatDue(value: string, now: Date = new Date()) {
  const text = formatShortDate(value, now);
  return text === '—' ? '' : text;
}
