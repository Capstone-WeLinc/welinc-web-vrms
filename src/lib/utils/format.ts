// Suite spec 0022: dates show `2026-10-14`, times `10:25`, both in Asia/Manila whatever the
// device's zone. Only day and month headings keep words.
const ZONE = 'Asia/Manila';
const DATE = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const TIME = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const HEADING = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric' });
const READABLE = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric' });
const MONTH_HEADING = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'long', year: 'numeric' });

/** Intl throws on an invalid date, which would take the whole page down while rendering. */
function formatWith(format: Intl.DateTimeFormat, value: string | Date) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? format.format(date) : '—';
}

/** `2026-10-14 10:25` */
export function formatDate(value: string | Date) {
  return formatDateTime(value);
}

const pesoFormat = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** `₱7,670.00`: money always shows centavos. */
export function formatPeso(amount: number) {
  return `₱${pesoFormat.format(amount)}`;
}

const wholeFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 });
const millionFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 });

/** `₱84,310` or `₱1.2M`: only for chart axes and a page's headline number. */
export function formatPesoCompact(amount: number) {
  return Math.abs(amount) >= 1_000_000 ? `₱${millionFormat.format(amount / 1_000_000)}M` : `₱${wholeFormat.format(amount)}`;
}

const hoursFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 2 });

/** `2 h`, `1.5 h`, `0.25 h` (spec 0007). */
export function formatHours(hours: number) {
  return `${hoursFormat.format(hours)} h`;
}

/** `2026-10-14` */
export function formatShortDate(value: string | Date) {
  return formatWith(DATE, value);
}

/** `Nov 30, 2026`: the readable date the guide screens use (Manila calendar day). */
export function formatReadableDate(value: string | Date) {
  return formatWith(READABLE, value);
}

/** `10:25` */
export function formatClockTime(value: string | Date) {
  return formatWith(TIME, value);
}

/** `2026-10-14 10:25` */
export function formatDateTime(value: string | Date) {
  const date = formatShortDate(value);
  return date === '—' ? date : `${date} ${formatClockTime(value)}`;
}

/** `October 2026` */
export function formatMonthHeading(value: string | Date) {
  return formatWith(MONTH_HEADING, value);
}

/** Manila `YYYY-MM` key for grouping by month. */
export function monthKey(value: string | Date) {
  return dayKey(value).slice(0, 7);
}

/** Manila `YYYY-MM-DD` key for grouping by day. */
export function dayKey(value: string | Date) {
  return formatShortDate(value);
}

/** "Today", "Yesterday", else `Mon, Oct 18`, plus `, 2025` outside the current year. Manila calendar days. */
export function formatDayHeading(value: string | Date, now: Date = new Date()) {
  const key = dayKey(value);
  if (key === dayKey(now)) return 'Today';
  // Manila has no daylight saving, so 24 hours back is always the day before
  if (key === dayKey(new Date(now.getTime() - 86_400_000))) return 'Yesterday';
  const text = formatWith(HEADING, value);
  return key.slice(0, 4) === dayKey(now).slice(0, 4) ? text : `${text}, ${key.slice(0, 4)}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days from `from` to `to`, rounded down: "Same day", "1 day" or "N days". */
export function formatDuration(from: string, to: string) {
  const days = Math.max(0, Math.floor((Date.parse(to) - Date.parse(from)) / DAY_MS));
  if (days === 0) return 'Same day';
  return days === 1 ? '1 day' : `${days} days`;
}

/** Two letters for an avatar: first and last word of the name, else its first two letters. */
export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.trim().slice(0, 2);
  return letters.toUpperCase();
}

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago", else a short date. */
export function formatRelativeTime(value: string | Date, now: Date = new Date()) {
  const minutes = Math.floor((now.getTime() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return days === 1 ? '1 day ago' : `${days} days ago`;
  return formatShortDate(value);
}
