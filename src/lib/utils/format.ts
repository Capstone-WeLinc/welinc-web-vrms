// Suite spec 0023: dates on screen read as words (`Nov 30`, `Nov 30, 2025`), times `10:25`, both in
// Asia/Manila whatever the device's zone. ISO `2026-10-14` is for exports, file names, grouping keys
// and anything a machine reads (`formatIsoDate`, `dayKey`, `monthKey`).
const ZONE = 'Asia/Manila';
const DATE = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const TIME = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const HEADING = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, weekday: 'short', month: 'short', day: 'numeric' });
const SHORT = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'short', day: 'numeric' });
const YEAR = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric' });
const CAL_SHORT = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const CAL_LONG = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const READABLE = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric' });
const MONTH_HEADING = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, month: 'long', year: 'numeric' });

/** Intl throws on an invalid date, which would take the whole page down while rendering. */
function formatWith(format: Intl.DateTimeFormat, value: string | Date) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? format.format(date) : '—';
}

/** `Oct 14 10:25`, or `Oct 14, 2025 10:25` outside the current year. */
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

/** `Oct 14` in the current Manila year, else `Oct 14, 2025`. For tight cells and lists. */
export function formatShortDate(value: string | Date, now: Date = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return YEAR.format(date) === YEAR.format(now) ? SHORT.format(date) : READABLE.format(date);
}

/** A calendar day with no zone (`2026-11-29`, as BMS sends it) as words: `Nov 29`, `Nov 29, 2025` outside this year. Never shifts zone. */
export function formatCalendarDay(day: string, now: Date = new Date()) {
  const date = new Date(`${day.slice(0, 10)}T12:00:00Z`);
  if (!Number.isFinite(date.getTime())) return day;
  const sameYear = date.getUTCFullYear() === Number(YEAR.format(now));
  return (sameYear ? CAL_SHORT : CAL_LONG).format(date);
}

/** `2026-10-14`: exports, file names and anything machine read; never shown as a label. */
export function formatIsoDate(value: string | Date) {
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

/** `Oct 14 10:25`, or `Oct 14, 2025 10:25` outside the current year. */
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
  return formatIsoDate(value);
}

/** Whole Manila calendar days from `now` to `value` (0 = today, 1 = tomorrow, -1 = yesterday). */
export function manilaDayDiff(value: Date, now: Date): number {
  const toUtcDay = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtcDay(dayKey(value)) - toUtcDay(dayKey(now))) / DAY_MS);
}

/**
 * Suite spec 0023 rule 5: day part for forms, side panels and due lines.
 * Within six Manila calendar days of `now`: "Today", "Tomorrow", "Yesterday", or "Sun, Dec 13".
 * Further away: "Dec 24" in the current Manila year, else "Dec 24, 2027".
 */
export function formatNearDay(value: string | Date, now: Date = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const diff = manilaDayDiff(date, now);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (Math.abs(diff) <= 6) return HEADING.format(date);
  return formatShortDate(date, now);
}

/**
 * Suite spec 0023 rule 5: within six Manila calendar days of `now`, "Today 17:40",
 * "Tomorrow 09:40", "Yesterday 16:10", "Sun, Dec 13 09:40"; else "Dec 24 09:40"
 * (with the year when not in `now`'s Manila year).
 */
export function formatNearDateTime(value: string | Date, now: Date = new Date()) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return `${formatNearDay(date, now)} ${formatClockTime(date)}`;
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

/**
 * Spec 0049, AC-24: whole minutes as days and hours: "2 d 5 h" (or "2 d"), under a day
 * "5 h 20 min" (or "5 h"), under an hour "20 min". Negative and missing read as 0.
 */
export function formatMinutesSpan(minutes: number | null | undefined) {
  const total = Math.max(0, Math.floor(Number.isFinite(minutes) ? (minutes as number) : 0));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  if (days > 0) return hours > 0 ? `${days} d ${hours} h` : `${days} d`;
  if (hours > 0) return mins > 0 ? `${hours} h ${mins} min` : `${hours} h`;
  return `${mins} min`;
}
