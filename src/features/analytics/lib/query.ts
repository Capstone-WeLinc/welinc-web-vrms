import {
  ANALYTICS_PERIODS,
  NUMBER_KEYS,
  type AnalyticsPeriod,
  type AnalyticsPeriodRange,
  type AnalyticsQueryParams,
  type NumberKey,
} from '@/lib/api/analyticsApi';

export const DEFAULT_NUMBER: NumberKey = 'days';
export const DEFAULT_ANALYTICS_PERIOD: AnalyticsPeriod = 'last_6_months';

export const PERIOD_LABELS: Record<AnalyticsPeriod, string> = {
  last_month: 'Last month',
  last_3_months: 'Last 3 months',
  last_6_months: 'Last 6 months',
  last_12_months: 'Last 12 months',
  this_year: 'This year',
  custom: 'Custom dates',
};

export const PRESET_PERIODS: Exclude<AnalyticsPeriod, 'custom'>[] = [
  'last_month',
  'last_3_months',
  'last_6_months',
  'last_12_months',
  'this_year',
];

const MANILA_OFFSET_MS = 8 * 3_600_000;
const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export interface CalendarDay {
  y: number;
  m: number;
  d: number;
}

export interface AnalyticsQuery {
  rawNumber: string | null;
  number: NumberKey;
  period: AnalyticsPeriod;
  from: string;
  to: string;
  garageId: string | null;
  categoryId: string | null;
  /** A truck model key (spec 0051, AC-18). */
  model: string | null;
}

export function isAnalyticsPeriod(value: string | null | undefined): value is AnalyticsPeriod {
  return ANALYTICS_PERIODS.includes(value as AnalyticsPeriod);
}

export function allowedNumberKeys({ canViewCosts, aiOn }: { canViewCosts: boolean; aiOn: boolean }): NumberKey[] {
  return NUMBER_KEYS.filter((key) => {
    if (key === 'spend' && !canViewCosts) return false;
    if (key === 'ai' && !aiOn) return false;
    return true;
  });
}

export function resolveNumberKey(
  raw: string | null | undefined,
  allowed: readonly NumberKey[] = NUMBER_KEYS,
): NumberKey {
  if (raw && allowed.includes(raw as NumberKey)) return raw as NumberKey;
  return allowed.includes(DEFAULT_NUMBER) ? DEFAULT_NUMBER : (allowed[0] ?? DEFAULT_NUMBER);
}

export function normDay(y: number, m: number, d: number): CalendarDay {
  const date = new Date(Date.UTC(y, m, d));
  return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() };
}

export function dayToIso({ y, m, d }: CalendarDay): string {
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
}

export function parseIsoDay(iso: string | null | undefined): CalendarDay | null {
  if (!iso) return null;
  const hit = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!hit) return null;
  const day = normDay(Number(hit[1]), Number(hit[2]) - 1, Number(hit[3]));
  return dayToIso(day) === iso ? day : null;
}

export function dayEpoch({ y, m, d }: CalendarDay): number {
  return Date.UTC(y, m, d);
}

export function addIsoDays(iso: string, delta: number): string {
  const parsed = parseIsoDay(iso);
  if (!parsed) return '';
  return dayToIso(normDay(parsed.y, parsed.m, parsed.d + delta));
}

export function diffIsoDays(fromIso: string, toIso: string): number {
  const a = parseIsoDay(fromIso);
  const b = parseIsoDay(toIso);
  if (!a || !b) return 0;
  return Math.round((dayEpoch(b) - dayEpoch(a)) / DAY_MS);
}

export function manilaDay(at: Date = new Date()): CalendarDay {
  const shifted = new Date(at.getTime() + MANILA_OFFSET_MS);
  return {
    y: shifted.getUTCFullYear(),
    m: shifted.getUTCMonth(),
    d: shifted.getUTCDate(),
  };
}

export function manilaTodayIso(at: Date = new Date()): string {
  return dayToIso(manilaDay(at));
}

/** Exclusive `to` in the address becomes the last included day for `<input type="date">`. */
export function exclusiveToPickerTo(exclusiveTo: string): string {
  return addIsoDays(exclusiveTo, -1);
}

/** Inclusive end day from `<input type="date">` becomes exclusive `to` for the address. */
export function pickerToExclusiveTo(inclusiveTo: string): string {
  return addIsoDays(inclusiveTo, 1);
}

export function validateCustomDates(fromInclusive: string, toInclusive: string, now: Date = new Date()): string | null {
  const fromDay = parseIsoDay(fromInclusive);
  const toDay = parseIsoDay(toInclusive);
  if (!fromDay || !toDay) return 'Pick both dates';
  const today = manilaDay(now);
  if (dayEpoch(fromDay) > dayEpoch(today)) return 'The start cannot be after today';
  if (dayEpoch(toDay) < dayEpoch(fromDay)) return 'The start must be on or before the end';
  const exclusiveTo = normDay(toDay.y, toDay.m, toDay.d + 1);
  if ((dayEpoch(exclusiveTo) - dayEpoch(fromDay)) / DAY_MS > 5 * 366) {
    return 'A period holds at most 5 years';
  }
  return null;
}

const PRESET_MONTH_COUNT: Record<'last_month' | 'last_3_months' | 'last_6_months' | 'last_12_months', number> = {
  last_month: 1,
  last_3_months: 3,
  last_6_months: 6,
  last_12_months: 12,
};

export function isInvalidCustomPeriod(params: AnalyticsQueryParams, now: Date = new Date()): boolean {
  if (params.period !== 'custom') return false;
  const fromDay = parseIsoDay(params.from);
  const toDay = parseIsoDay(params.to);
  if (!fromDay || !toDay) return true;
  const today = manilaDay(now);
  const endOfToday = normDay(today.y, today.m, today.d + 1);
  if (dayEpoch(fromDay) >= dayEpoch(endOfToday)) return true;
  const cutTo = dayEpoch(toDay) > dayEpoch(endOfToday) ? endOfToday : toDay;
  const span = (dayEpoch(cutTo) - dayEpoch(fromDay)) / DAY_MS;
  return span <= 0 || span > 5 * 366;
}

export function resolveAnalyticsPeriod(params: AnalyticsQueryParams, now: Date = new Date()): AnalyticsPeriodRange {
  const today = manilaDay(now);
  const preset = params.period && isAnalyticsPeriod(params.period) ? params.period : DEFAULT_ANALYTICS_PERIOD;

  if (preset === 'this_year') {
    const from = dayToIso(normDay(today.y, 0, 1));
    const to = dayToIso(normDay(today.y, today.m, today.d + 1));
    const previousFrom = dayToIso(normDay(today.y - 1, 0, 1));
    const prevMonthEnd = normDay(today.y - 1, today.m + 1, 0).d;
    const clampedDay = Math.min(today.d, prevMonthEnd);
    const previousTo = dayToIso(normDay(today.y - 1, today.m, clampedDay + 1));
    return { from, to, previousFrom, previousTo };
  }

  if (preset === 'custom') {
    const fromDay = parseIsoDay(params.from);
    const toDay = parseIsoDay(params.to);
    if (fromDay && toDay) {
      const endOfToday = normDay(today.y, today.m, today.d + 1);
      const cutTo = dayEpoch(toDay) > dayEpoch(endOfToday) ? endOfToday : toDay;
      const span = Math.round((dayEpoch(cutTo) - dayEpoch(fromDay)) / DAY_MS);
      if (span > 0 && span <= 5 * 366 && dayEpoch(fromDay) < dayEpoch(endOfToday)) {
        const from = dayToIso(fromDay);
        const to = dayToIso(cutTo);
        return {
          from,
          to,
          previousFrom: addIsoDays(from, -span),
          previousTo: from,
        };
      }
    }
  }

  const count = PRESET_MONTH_COUNT[preset === 'custom' ? 'last_6_months' : preset];
  const from = dayToIso(normDay(today.y, today.m - count, 1));
  const to = dayToIso(normDay(today.y, today.m, 1));
  const previousFrom = dayToIso(normDay(today.y, today.m - count * 2, 1));
  return { from, to, previousFrom, previousTo: from };
}

export function presetHintText(preset: Exclude<AnalyticsPeriod, 'custom'>, now: Date = new Date()): string {
  const today = manilaDay(now);
  if (preset === 'this_year') {
    if (today.m === 0 && today.d === 1) return 'Jan 1';
    return `Jan 1 to ${MONTHS[today.m]} ${today.d}`;
  }
  const count = PRESET_MONTH_COUNT[preset];
  const start = normDay(today.y, today.m - count, 1);
  const end = normDay(today.y, today.m - 1, 1);
  if (count === 1) return MONTHS[end.m];
  return `${MONTHS[start.m]} to ${MONTHS[end.m]}`;
}

export function parseAnalyticsQuery(
  params: URLSearchParams,
  allowed: readonly NumberKey[] = NUMBER_KEYS,
): AnalyticsQuery {
  const rawNumber = params.get('number');
  const askedPeriod = params.get('period');
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const hasCustomBounds = Boolean(from || to);
  const period: AnalyticsPeriod = isAnalyticsPeriod(askedPeriod)
    ? askedPeriod
    : hasCustomBounds
      ? 'custom'
      : DEFAULT_ANALYTICS_PERIOD;
  const garageId = params.get('garageId')?.trim() || null;
  const categoryId = params.get('categoryId')?.trim() || null;
  const model = params.get('model')?.trim().toLowerCase() || null;

  return {
    rawNumber,
    number: resolveNumberKey(rawNumber, allowed),
    period,
    from: period === 'custom' ? from : '',
    to: period === 'custom' ? to : '',
    garageId,
    categoryId,
    model,
  };
}

export function toAnalyticsParams(
  query: Pick<AnalyticsQuery, 'period' | 'from' | 'to' | 'garageId' | 'categoryId' | 'model'>,
  options: { number?: NumberKey | null; keepDefaultNumber?: boolean } = {},
): URLSearchParams {
  const out = new URLSearchParams();
  if (options.number) {
    if (options.keepDefaultNumber || options.number !== DEFAULT_NUMBER) {
      out.set('number', options.number);
    }
  }
  if (query.period === 'custom') {
    out.set('period', 'custom');
    if (query.from) out.set('from', query.from);
    if (query.to) out.set('to', query.to);
  } else if (query.period !== DEFAULT_ANALYTICS_PERIOD) {
    out.set('period', query.period);
  }
  if (query.garageId) out.set('garageId', query.garageId);
  if (query.categoryId) out.set('categoryId', query.categoryId);
  if (query.model) out.set('model', query.model);
  return out;
}

export function toRequestParams(
  query: Pick<AnalyticsQuery, 'period' | 'from' | 'to' | 'garageId' | 'categoryId' | 'model'>,
): AnalyticsQueryParams {
  const out: AnalyticsQueryParams = { period: query.period };
  if (query.period === 'custom') {
    if (query.from) out.from = query.from;
    if (query.to) out.to = query.to;
  }
  if (query.garageId) out.garageId = query.garageId;
  if (query.categoryId) out.categoryId = query.categoryId;
  if (query.model) out.model = query.model;
  return out;
}

export function hasActiveFilters(
  query: Pick<AnalyticsQuery, 'period' | 'garageId' | 'categoryId' | 'model'>,
): boolean {
  return (
    query.period !== DEFAULT_ANALYTICS_PERIOD ||
    query.garageId !== null ||
    query.categoryId !== null ||
    query.model !== null
  );
}

export function resetAnalyticsFilters(query: AnalyticsQuery): AnalyticsQuery {
  return {
    ...query,
    period: DEFAULT_ANALYTICS_PERIOD,
    from: '',
    to: '',
    garageId: null,
    categoryId: null,
    model: null,
  };
}
