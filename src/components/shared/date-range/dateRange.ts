// Spec 0003 date presets. Every boundary is midnight in Manila (Asia/Manila, UTC+8, no daylight
// saving), whatever time zone the device is set to.

import { dayKey } from '../../../lib/utils/format';

export type DatePreset = 'all' | 'month' | '90d' | 'year' | 'custom';

export type DateRangeValue = {
  preset: DatePreset;
  /** `YYYY-MM-DD` from the date input, only read for Custom. Inclusive. */
  from: string;
  /** `YYYY-MM-DD`, inclusive. */
  to: string;
};

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'month', label: 'This month' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'This year' },
  { value: 'custom', label: 'Custom' },
];

export const ALL_TIME: DateRangeValue = { preset: 'all', from: '', to: '' };

export const RANGE_ORDER_ERROR = 'Start date must be on or before the end date.';

export type ResolvedRange =
  /** Send these (both absent for All time). */
  | { status: 'ready'; from?: string; to?: string }
  /** Custom with a date missing: send nothing yet. */
  | { status: 'incomplete' }
  /** Custom with from after to: show the error, send nothing. */
  | { status: 'invalid'; error: string };

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

/** Midnight in Manila at the start of `YYYY-MM-DD`, moved by `plusDays` calendar days. */
function manilaMidnight(day: string, plusDays = 0): Date {
  const [y, m, d] = day.split('-').map(Number);
  // Manila is UTC+8 all year, so its midnight is 16:00 UTC the day before.
  return new Date(Date.UTC(y, m - 1, d + plusDays) - MANILA_OFFSET_MS);
}

function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(manilaMidnight(value).getTime());
}

/** Turns a range into the `from` (inclusive) and `to` (exclusive) ISO instants the API takes. */
export function resolveRange(value: DateRangeValue, now: Date = new Date()): ResolvedRange {
  const today = dayKey(now);
  const [y, m] = today.split('-').map(Number);
  const first = (year: number, month: number) => manilaMidnight(`${year}-${String(month).padStart(2, '0')}-01`);
  const span = (from: Date, to: Date): ResolvedRange => ({
    status: 'ready',
    from: from.toISOString(),
    to: to.toISOString(),
  });

  switch (value.preset) {
    case 'all':
      return { status: 'ready' };
    case 'month':
      return span(first(y, m), m === 12 ? first(y + 1, 1) : first(y, m + 1));
    case '90d':
      return span(manilaMidnight(today, -89), manilaMidnight(today, 1));
    case 'year':
      return span(first(y, 1), first(y + 1, 1));
    case 'custom': {
      if (!validDay(value.from) || !validDay(value.to)) return { status: 'incomplete' };
      const from = manilaMidnight(value.from);
      if (value.from > value.to) return { status: 'invalid', error: RANGE_ORDER_ERROR };
      return span(from, manilaMidnight(value.to, 1));
    }
  }
}
