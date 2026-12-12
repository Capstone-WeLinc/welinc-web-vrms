import type { CellValue, ColumnType, Frequency, ReportGroup, ReportInfo, Subscription } from '@/lib/api/reportsApi';
import { formatMinutesSpan } from '@/lib/utils/format';

// Spec 0041, AC-2 and AC-44 to AC-47: the pure rules of the /reports landing.

export const GROUPS: ReportGroup[] = ['Daily operations', 'Repairs', 'Costs', 'People'];

export type View = 'all' | 'favorites' | 'saved' | 'scheduled' | 'exports' | ReportGroup;

export const FREQUENCY_LABELS: Record<Frequency, string> = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly' };

/** AC-36: what each send covers, said before subscribing. */
export const FREQUENCY_COVERS: Record<Frequency, string> = {
  DAILY: 'Sent every day, as of that morning.',
  WEEKLY: 'Sent every Monday. Covers the previous week.',
  MONTHLY: 'Sent on the 1st. Covers the previous month.',
  YEARLY: 'Sent on January 1. Covers the previous year.',
};

const slot = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Manila' });

export const sendTime = (iso: string) => slot.format(new Date(iso));

const manilaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' });
const dayWords = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Manila' });

/** "tomorrow at 7:00 AM": today and tomorrow by name, later days by date, Manila time. */
export function nextSendWords(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const day = manilaDay.format(at);
  const name = day === manilaDay.format(now) ? 'today' : day === manilaDay.format(new Date(now.getTime() + 86_400_000)) ? 'tomorrow' : dayWords.format(at);
  return `${name} at ${clockWords(clock.format(at))}`;
}

/** The line under a subscription: when it sends next, or why it doesn't. */
export function subscriptionLine(
  item: Pick<Subscription, 'nextRunAt' | 'filters' | 'pausedReason' | 'skipWhenEmpty'> & Partial<Pick<Subscription, 'frequency' | 'days' | 'monthDay' | 'sendTime'>>,
): string {
  const when = item.pausedReason ? 'Paused: you no longer have access' : `Next ${sendTime(item.nextRunAt)}`;
  // QA Dec 2026: the schedule's own days and time lead, when the backend sends them
  const schedule =
    item.frequency && item.sendTime ? scheduleWords(item.frequency, { days: item.days ?? [], monthDay: item.monthDay ?? null, sendTime: item.sendTime }) : '';
  const lead = schedule ? [schedule, when.charAt(0).toLowerCase() + when.slice(1)] : [when];
  return [...lead, item.filters, item.skipWhenEmpty ? 'skips empty' : ''].filter(Boolean).join(', ');
}

export const PDF_ROW_CAP = 2000;
export const EXPORT_ROW_CAP = 100_000;

/** AC-46: at most four columns per report; the server drops the ones the caller may not see. */
export const SAMPLE_COLUMNS: Record<string, string[]> = {
  'active-repairs': ['plate', 'status', 'daysInShop', 'dueState'],
  'overdue-tickets': ['plate', 'priority', 'daysOverdue', 'mechanics'],
  'repair-tickets': ['ticketId', 'plate', 'status', 'total'],
  'completed-repairs': ['ticketId', 'plate', 'turnaroundDays', 'dueResult'],
  'repairs-per-vehicle': ['plate', 'repairs', 'repeatRepairs', 'totalCost'],
  'repair-costs': ['period', 'tickets', 'total', 'change'],
  'outsourced-repairs': ['jobOrder', 'shop', 'daysAtShop', 'dueResult'],
  'mechanic-workload': ['mechanic', 'openNow', 'closed', 'onTimePercent'],
  holds: ['plate', 'reason', 'timeOnHold', 'decision'],
};

export const DATE_BASIS: Record<ReportInfo['dateBasis'], string> = {
  none: 'Right now',
  created: 'By created date',
  closed: 'By closed date',
  due: 'By due date',
  sent: 'By sent date',
  // Spec 0049, AC-24: the Holds report's period is on the hold's start
  started: 'By start date',
};

/** AC-17: what an empty result says. */
export function emptyText(key: string): string {
  if (key === 'overdue-tickets') return 'Nothing overdue. Every open ticket is on track.';
  if (key === 'active-repairs') return 'No trucks in the shop right now.';
  return 'No rows match these filters';
}

/** AC-47: by name and description, ignoring case. */
export function searchReports<T extends { title?: string; name?: string; description: string | null }>(reports: T[], search: string): T[] {
  const needle = search.trim().toLowerCase();
  if (!needle) return reports;
  return reports.filter((r) => `${r.title ?? r.name} ${r.description ?? ''}`.toLowerCase().includes(needle));
}

export function inView(reports: ReportInfo[], view: View, favorites: string[]): ReportInfo[] {
  // The Yours views list their own rows; the panel keeps following the whole library
  if (view === 'all' || view === 'saved' || view === 'scheduled' || view === 'exports') return reports;
  if (view === 'favorites') return reports.filter((r) => favorites.includes(r.key));
  return reports.filter((r) => r.group === view);
}

/**
 * The list's sections in order. QA: in All reports the starred ones come first under Favorites,
 * and leave their own group so none shows twice. Other views keep only the groups.
 */
export function listSections(
  reports: ReportInfo[],
  favorites: string[],
  pinFavorites: boolean,
): { heading: string; items: ReportInfo[] }[] {
  const starred = pinFavorites ? reports.filter((r) => favorites.includes(r.key)) : [];
  const rest = reports.filter((r) => !starred.includes(r));
  return [
    { heading: 'Favorites', items: starred },
    ...GROUPS.map((group) => ({ heading: group as string, items: rest.filter((r) => r.group === group) })),
  ].filter((section) => section.items.length > 0);
}

/**
 * The schedule dialog's line for a cadence. A snapshot report (no date basis: Overdue tickets,
 * Active repairs) is the list as of the send, whatever the cadence, so it never covers a past period.
 */
export function coversWords(report: Pick<ReportInfo, 'dateBasis'>, frequency: Frequency, choice?: ScheduleDays): string {
  const custom = choice && hasCustomDays(frequency, choice);
  if (report.dateBasis !== 'none') {
    // Mon and Thu, or the 15th: each send covers the days since the one before (as the backend says)
    return custom ? `Sent ${scheduleDayWords(frequency, choice)}. Covers the days since the previous send.` : FREQUENCY_COVERS[frequency];
  }
  const when = choice ? scheduleDayWords(frequency, choice) : { DAILY: 'every day', WEEKLY: 'every Monday', MONTHLY: 'on the 1st', YEARLY: 'on January 1' }[frequency];
  return `Sent ${when}, as of that morning.`;
}

// QA Dec 2026: a schedule's own days and send time (backend POST/PATCH days, monthDay, sendTime).

/** Days of the week, 0 Sunday to 6 Saturday; an empty list is the cadence's default. */
export interface ScheduleDays {
  days: number[];
  /** MONTHLY: 1 to 28, or LAST_DAY; null is the 1st */
  monthDay: number | null;
}

export interface ScheduleChoice extends ScheduleDays {
  /** HH:MM, Manila time */
  sendTime: string;
}

export const LAST_DAY = -1;
export const WEEKDAYS = [1, 2, 3, 4, 5];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Monday first, the way people read a week */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const DEFAULT_SEND_TIME = '07:00';

const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((d, i) => d === b[i]);
const sorted = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

/** Days the backend stores: every day, or Mondays for a weekly one, is the default (empty). */
export function normalDays(frequency: Frequency, days: number[]): number[] {
  if (frequency !== 'DAILY' && frequency !== 'WEEKLY') return [];
  const list = sorted(days);
  if (frequency === 'DAILY' && list.length === 7) return [];
  if (frequency === 'WEEKLY' && sameDays(list, [1])) return [];
  return list;
}

/** Same rule as the backend: only weekly and monthly sends cover the days since the previous one. */
export function hasCustomDays(frequency: Frequency, choice: ScheduleDays): boolean {
  if (frequency === 'WEEKLY') return normalDays(frequency, choice.days).length > 0;
  if (frequency === 'MONTHLY') return choice.monthDay !== null && choice.monthDay !== 1;
  return false;
}

export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' }) as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${suffix}`;
}

function listWords(words: string[]): string {
  return words.length <= 2 ? words.join(' and ') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** "every day", "on weekdays", "every Mon and Thu", "on the 15th", "on the last day of the month". */
export function scheduleDayWords(frequency: Frequency, choice: ScheduleDays): string {
  if (frequency === 'YEARLY') return 'on January 1';
  if (frequency === 'MONTHLY') {
    if (choice.monthDay === LAST_DAY) return 'on the last day of the month';
    return `on the ${ordinal(choice.monthDay ?? 1)}`;
  }
  const days = normalDays(frequency, choice.days);
  if (days.length === 0) return frequency === 'WEEKLY' ? 'every Monday' : 'every day';
  if (sameDays(days, WEEKDAYS)) return 'on weekdays';
  return `every ${listWords(WEEK_ORDER.filter((d) => days.includes(d)).map((d) => DAY_SHORT[d]))}`;
}

/** "Every Mon and Thu at 8:30 AM" */
export function scheduleWords(frequency: Frequency, choice: ScheduleChoice): string {
  const words = scheduleDayWords(frequency, choice);
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} at ${clockWords(choice.sendTime)}`;
}

/** The send time a cadence has by default, read from the report's next default send. */
export function defaultSendTime(nextRun: string | undefined): string {
  return nextRun ? clock.format(new Date(nextRun)) : DEFAULT_SEND_TIME;
}

/** Why the choice can't be saved, or null. */
export function scheduleProblem(frequency: Frequency, choice: ScheduleChoice): string | null {
  if ((frequency === 'WEEKLY' || frequency === 'DAILY') && choice.days.length === 0) return 'Pick at least one day.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(choice.sendTime)) return 'Enter a time like 07:00.';
  return null;
}

/**
 * The body the backend takes. Days only go with daily and weekly, a day of the month only with
 * monthly. The time is sent only when it isn't the default (null keeps the reports setting).
 */
export function scheduleBody(
  frequency: Frequency,
  choice: ScheduleChoice,
  defaultTime: string,
  hadCustomTime = false,
): { days: number[]; monthDay: number | null; sendTime: string | null } {
  return {
    days: normalDays(frequency, choice.days),
    monthDay: frequency === 'MONTHLY' && choice.monthDay !== 1 ? choice.monthDay : null,
    sendTime: choice.sendTime === defaultTime && !hadCustomTime ? null : choice.sendTime,
  };
}

/** The choice a dialog starts from: the stored days (the defaults spelled out) and time. */
export function startingChoice(
  frequency: Frequency,
  stored: { days?: number[]; monthDay?: number | null; sendTime?: string } | undefined,
  defaultTime: string,
): ScheduleChoice {
  const days = stored?.days?.length ? sorted(stored.days) : frequency === 'WEEKLY' ? [1] : [0, 1, 2, 3, 4, 5, 6];
  return { days, monthDay: stored?.monthDay ?? null, sendTime: stored?.sendTime ?? defaultTime };
}

/** True when the choice is the cadence's default days and the default time. */
export function isDefaultSchedule(frequency: Frequency, choice: ScheduleChoice, defaultTime: string): boolean {
  const body = scheduleBody(frequency, choice, defaultTime);
  return body.days.length === 0 && body.monthDay === null && body.sendTime === null;
}

/** QA: what Skip when there's nothing to report means, for this cadence. */
export function skipHelp(frequency: Frequency): string {
  const period = { DAILY: 'that day', WEEKLY: 'that week', MONTHLY: 'that month', YEARLY: 'that year' }[frequency];
  return `If the report has no rows ${period}, we don’t send it. Off: you get it anyway, saying there was nothing.`;
}

const number = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 });
const peso = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 0 });
const day = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });

/** A number, peso, percent or date cell as text; codes read as words. */
export function formatCell(value: CellValue, type: ColumnType): string {
  if (value === null || value === '') return '';
  if (type === 'peso') return peso.format(Number(value));
  if (type === 'percent') return `${number.format(Number(value))}%`;
  // Spec 0049, AC-24: "2 d 5 h"
  if (type === 'duration') return formatMinutesSpan(Number(value));
  if (type === 'int' || type === 'decimal') return number.format(Number(value));
  if (type === 'date' || type === 'datetime') return day.format(new Date(value));
  return String(value);
}

/** Columns that right align and use tabular figures; spec 0049 adds `duration`. */
const NUMERIC_TYPES: ColumnType[] = ['peso', 'int', 'decimal', 'percent', 'duration'];

export function isNumericColumn(type: ColumnType) {
  return NUMERIC_TYPES.includes(type);
}

/** Spec 0049, AC-24: a breakdown cell; an empty one reads as a dash. */
export function breakdownCell(value: CellValue, type: ColumnType): string {
  return formatCell(value, type) || '–';
}

/** AC-21 and AC-22: why a format can't be chosen for this many rows, or null. */
export function exportBlocked(format: 'csv' | 'xlsx' | 'pdf', rows: number): string | null {
  if (rows > EXPORT_ROW_CAP) return 'Narrow the filters: exports hold up to 100,000 rows';
  if (format === 'pdf' && rows > PDF_ROW_CAP) {
    return `PDF holds up to 2,000 rows. Use Excel for these ${rows.toLocaleString('en-US')} rows`;
  }
  return null;
}

const FAILURES: Record<string, string> = {
  PDF_TOO_MANY_ROWS: 'Too many rows for PDF',
  EXPORT_TOO_LARGE: 'Over 100,000 rows',
  EXPORT_BUSY: 'Other exports were running',
  ABORTED: 'The download was interrupted',
};

/** Why an export failed, or null when it worked. */
export function failureReason(outcome: string): string | null {
  if (outcome === 'ok') return null;
  return FAILURES[outcome.replace('failed: ', '')] ?? 'The export failed';
}

/** The landing's export query: its garage filter, for a report that can narrow by garage. */
export function landingQuery(report: { filters?: string[] }, garageId: string | undefined): string | undefined {
  return garageId && report.filters?.includes('garageId') ? new URLSearchParams({ garageId }).toString() : undefined;
}

/** "07:00" as "7:00 AM" */
export function clockWords(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
