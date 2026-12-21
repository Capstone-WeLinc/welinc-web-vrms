// Spec 0041, AC-14: period presets as `from` (inclusive) and `to` (exclusive) in Philippine time
// (Asia/Manila, UTC+8, no daylight saving). Mirrors the backend's period.ts; both answer in dates.

export const PERIOD_PRESETS = ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'this_year', 'last_year', 'custom'] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  this_week: 'This week',
  last_week: 'Last week',
  this_month: 'This month',
  last_month: 'Last month',
  this_year: 'This year',
  last_year: 'Last year',
  custom: 'Custom',
};

export const DEFAULT_PERIOD: PeriodPreset = 'this_month';

const OFFSET_MS = 8 * 3_600_000;

export const isPreset = (value: string | null | undefined): value is PeriodPreset => PERIOD_PRESETS.includes(value as PeriodPreset);

/** A calendar day without a time zone: year, month (0-11) and day. */
export interface Day {
  y: number;
  m: number;
  d: number;
}

const toIso = ({ y, m, d }: Day) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

const norm = (y: number, m: number, d: number): Day => {
  const date = new Date(Date.UTC(y, m, d));
  return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() };
};

/** The Manila calendar day of an instant. */
export function manilaDay(at: Date): Day {
  const shifted = new Date(at.getTime() + OFFSET_MS);
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth(), d: shifted.getUTCDate() };
}

/** `from` inclusive and `to` exclusive as ISO dates (YYYY-MM-DD) for a preset; null for custom. */
export function presetRange(preset: PeriodPreset, now: Date): { from: string; to: string } | null {
  if (preset === 'custom') return null;
  const { y, m, d } = manilaDay(now);
  const weekday = (new Date(Date.UTC(y, m, d)).getUTCDay() + 6) % 7; // Monday based weeks
  const at = (yy: number, mm: number, dd: number) => toIso(norm(yy, mm, dd));
  switch (preset) {
    case 'today':
      return { from: at(y, m, d), to: at(y, m, d + 1) };
    case 'yesterday':
      return { from: at(y, m, d - 1), to: at(y, m, d) };
    case 'this_week':
      return { from: at(y, m, d - weekday), to: at(y, m, d - weekday + 7) };
    case 'last_week':
      return { from: at(y, m, d - weekday - 7), to: at(y, m, d - weekday) };
    case 'this_month':
      return { from: at(y, m, 1), to: at(y, m + 1, 1) };
    case 'last_month':
      return { from: at(y, m - 1, 1), to: at(y, m, 1) };
    case 'this_year':
      return { from: at(y, 0, 1), to: at(y + 1, 0, 1) };
    case 'last_year':
      return { from: at(y - 1, 0, 1), to: at(y, 0, 1) };
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const parse = (iso: string): Day | null => {
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!hit) return null;
  const day = norm(Number(hit[1]), Number(hit[2]) - 1, Number(hit[3]));
  return toIso(day) === iso ? day : null;
};

/** An ISO date moved by whole days; empty for anything that is not a date. */
function shiftDay(iso: string, days: number): string {
  const day = parse(iso);
  return day ? toIso(norm(day.y, day.m, day.d + days)) : '';
}

/**
 * `to` is exclusive in the address and on the server (AC-14); the date boxes show the last
 * included day (as Analytics does).
 */
export const toPicker = ({ from, to }: { from: string; to: string }) => ({ from, last: shiftDay(to, -1) });
export const fromPicker = ({ from, last }: { from: string; last: string }) => ({ from, to: shiftDay(last, 1) });

/** "Nov 2026" when the preset is one whole month, else empty. */
export function monthText(preset: PeriodPreset, now: Date): string {
  if (preset !== 'this_month' && preset !== 'last_month') return '';
  const { y, m } = manilaDay(now);
  const month = norm(y, preset === 'last_month' ? m - 1 : m, 1);
  return `${MONTHS[month.m]} ${month.y}`;
}

/** "Dec 1, 2026" for an ISO date; empty for anything else. */
export function readableDay(iso: string): string {
  const day = parse(iso);
  return day ? `${MONTHS[day.m]} ${day.d}, ${day.y}` : '';
}

/**
 * The resolved dates shown under the Period dropdown: "Nov 1 – Nov 30, 2026". `to` is exclusive,
 * so the last shown day is the day before it. A single day reads "Dec 8, 2026".
 */
export function resolvedText(from: string, to: string): string {
  const a = parse(from);
  const b = parse(to);
  if (!a || !b) return '';
  const last = norm(b.y, b.m, b.d - 1);
  if (last.y === a.y && last.m === a.m && last.d === a.d) return readableDay(from);
  if (a.y === last.y) return `${MONTHS[a.m]} ${a.d} – ${MONTHS[last.m]} ${last.d}, ${last.y}`;
  return `${readableDay(from)} – ${readableDay(toIso(last))}`;
}

/** Why a custom range is not allowed, or null (BAD_PERIOD rules: both dates, from before to, 5 years). */
export function customError(from: string, to: string): string | null {
  const a = parse(from);
  const b = parse(to);
  if (!a || !b) return 'Pick both dates';
  const ms = Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d);
  if (ms <= 0) return 'The start must be before the end';
  if (ms / 86_400_000 > 5 * 366) return 'A period holds at most 5 years';
  return null;
}
