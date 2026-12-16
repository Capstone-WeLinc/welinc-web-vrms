import type {
  AnalyticsBucket,
  AnalyticsGarageRow,
  AnalyticsIssueTypeRow,
  AnalyticsNumberSummary,
  AnalyticsPeriodRange,
  NumberKey,
} from '@/lib/api/analyticsApi';
import { formatPeso } from '@/lib/utils/format';
import {
  addIsoDays,
  dayToIso,
  diffIsoDays,
  manilaTodayIso,
  normDay,
  parseIsoDay,
  type CalendarDay,
} from './query';

export interface NumberMeta {
  label: string;
  kind: 'total' | 'average' | 'rate';
  good: 'up' | 'down' | 'neither';
  trucksHeading: string;
}

export const NUMBER_META: Record<NumberKey, NumberMeta> = {
  closed: {
    label: 'Repairs closed',
    kind: 'total',
    good: 'neither',
    trucksHeading: 'Most repaired trucks',
  },
  days: {
    label: 'Average days in shop',
    kind: 'average',
    good: 'down',
    trucksHeading: 'Most days in the shop',
  },
  ontime: {
    label: 'Finished on time',
    kind: 'rate',
    good: 'up',
    trucksHeading: 'Most late repairs',
  },
  spend: {
    label: 'Repair spend',
    kind: 'total',
    good: 'neither',
    trucksHeading: 'Most expensive trucks',
  },
  repeat: {
    label: 'Comeback rate',
    kind: 'rate',
    good: 'down',
    trucksHeading: 'Most comebacks',
  },
  first: {
    label: 'Fixed first time',
    kind: 'rate',
    good: 'up',
    trucksHeading: 'Most second tries',
  },
  // Spec 0051, AC-22
  replaced: {
    label: 'Parts replaced',
    kind: 'total',
    good: 'neither',
    trucksHeading: 'Most replaced parts',
  },
  ai: {
    label: 'AI suggestions used',
    kind: 'rate',
    good: 'up',
    trucksHeading: 'Most suggested guides',
  },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export const BY_ISSUE_TYPE_TOOLTIP =
  'A repair with more than one issue type counts under each type, so these rows can add up to more than the total.';

export function isTotalNumber(key: NumberKey): boolean {
  return NUMBER_META[key].kind === 'total';
}

export function isRateNumber(key: NumberKey): boolean {
  return NUMBER_META[key].kind === 'rate';
}

export function isMoneyNumber(key: NumberKey): boolean {
  return key === 'spend';
}

export function tooFewText(key: NumberKey): string {
  return key === 'ai' ? 'Too few suggestions' : 'Too few repairs';
}

export function tooFewBeforeText(key: NumberKey): string {
  return key === 'ai' ? 'Too few suggestions before' : 'Too few repairs before';
}

export function tooFewTrendText(key: NumberKey): string {
  return key === 'ai' ? 'Too few suggestions for a trend' : 'Too few repairs for a trend';
}

export function formatHeadlineValue(key: NumberKey, value: number | null): string {
  if (value === null) return tooFewText(key);
  switch (key) {
    case 'closed':
    case 'replaced':
      return Math.round(value).toLocaleString('en-US');
    case 'days':
      return value.toFixed(1);
    case 'ontime':
    case 'first':
    case 'ai':
      return `${Math.round(value)}%`;
    case 'repeat':
      return `${value.toFixed(1)}%`;
    case 'spend':
      if (Math.abs(value) >= 1_000_000) {
        return `₱${(value / 1_000_000).toFixed(2)}M`;
      }
      return `₱${Math.round(value).toLocaleString('en-US')}`;
  }
}

export function formatBreakdownValue(key: NumberKey, value: number | null): string {
  if (value === null) return tooFewText(key);
  if (key === 'spend') return formatPeso(value);
  return formatHeadlineValue(key, value);
}

export function formatTruckValue(key: NumberKey, value: number): string {
  if (key === 'spend') return formatPeso(value);
  if (key === 'days') return value.toFixed(1);
  return Math.round(value).toLocaleString('en-US');
}

export function formatAxisTick(key: NumberKey, value: number): string {
  if (key === 'spend') {
    if (value === 0) return '₱0';
    if (Math.abs(value) >= 1_000_000) return `₱${+(value / 1_000_000).toFixed(2)}M`;
    if (Math.abs(value) >= 1_000) return `₱${Math.round(value / 1_000)}K`;
    return `₱${Math.round(value)}`;
  }
  if (isRateNumber(key)) return `${+value.toFixed(1)}%`;
  return `${+value.toFixed(1)}`;
}

/** Axis ticks on round steps (1, 2 or 5 times a power of ten), from 0 to just above the highest value. */
export function axisTicks(key: NumberKey, values: readonly number[]): number[] {
  if (isRateNumber(key) && key !== 'repeat') {
    return Math.min(...values) >= 50 ? [50, 75, 100] : [0, 25, 50, 75, 100];
  }
  const max = Math.max(1, ...values);
  const power = 10 ** Math.floor(Math.log10(max / 4));
  const step = [1, 2, 5, 10].map((n) => n * power).find((s) => s * 4 >= max) ?? 10 * power;
  const count = Math.ceil(+(max / step).toFixed(6));
  return Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(6));
}

export interface ChangeDescription {
  kind: 'none' | 'too_few_before' | 'same' | 'before_only' | 'changed';
  direction?: 'Up' | 'Down';
  tone: 'good' | 'bad' | 'neutral';
  previousText?: string;
  text: string;
}

export function describeChange(
  key: NumberKey,
  item: Pick<AnalyticsNumberSummary, 'value' | 'previous' | 'previousSample'>,
): ChangeDescription {
  if (item.previousSample === 0) {
    return { kind: 'none', tone: 'neutral', text: 'No earlier data' };
  }
  if (item.previous === null) {
    return { kind: 'too_few_before', tone: 'neutral', text: tooFewBeforeText(key) };
  }
  const previousText = formatHeadlineValue(key, item.previous);
  if (item.value === null) {
    return { kind: 'before_only', tone: 'neutral', previousText, text: `${previousText} before` };
  }
  const currentText = formatHeadlineValue(key, item.value);
  if (currentText === previousText) {
    return { kind: 'same', tone: 'neutral', text: 'Same as before' };
  }
  const up = item.value > item.previous;
  const direction = up ? 'Up' : 'Down';
  const good = NUMBER_META[key].good;
  const tone =
    good === 'neither'
      ? 'neutral'
      : (up && good === 'up') || (!up && good === 'down')
        ? 'good'
        : 'bad';
  return {
    kind: 'changed',
    direction,
    tone,
    previousText,
    text: `${direction} from ${previousText}`,
  };
}

export function describeGarageBefore(
  key: NumberKey,
  row: Pick<AnalyticsGarageRow, 'previous' | 'previousSample'>,
): { text: string; figure?: string } {
  if (row.previousSample === 0) return { text: 'No earlier data' };
  if (row.previous === null) return { text: tooFewBeforeText(key) };
  const figure = formatBreakdownValue(key, row.previous);
  return { text: `${figure} before`, figure };
}

function isWholeMonths(fromDay: CalendarDay, toDay: CalendarDay): boolean {
  return fromDay.d === 1 && toDay.d === 1 && (toDay.y > fromDay.y || (toDay.y === fromDay.y && toDay.m > fromDay.m));
}

function formatDayShort(day: CalendarDay, includeYear: boolean): string {
  return includeYear ? `${MONTHS[day.m]} ${day.d}, ${day.y}` : `${MONTHS[day.m]} ${day.d}`;
}

export function formatRangeText(from: string, to: string, options: { includeYear?: boolean } = {}): string {
  const a = parseIsoDay(from);
  const bEx = parseIsoDay(to);
  if (!a || !bEx) return '';
  const includeYear = options.includeYear ?? true;

  if (isWholeMonths(a, bEx)) {
    const lastMonth = normDay(bEx.y, bEx.m - 1, 1);
    if (a.y === lastMonth.y && a.m === lastMonth.m) {
      return includeYear ? `${MONTHS[a.m]} ${a.y}` : MONTHS[a.m];
    }
    if (!includeYear) {
      return `${MONTHS[a.m]} to ${MONTHS[lastMonth.m]}`;
    }
    if (a.y === lastMonth.y) {
      return `${MONTHS[a.m]} to ${MONTHS[lastMonth.m]} ${a.y}`;
    }
    return `${MONTHS[a.m]} ${a.y} to ${MONTHS[lastMonth.m]} ${lastMonth.y}`;
  }

  const last = normDay(bEx.y, bEx.m, bEx.d - 1);
  if (a.y === last.y && a.m === last.m && a.d === last.d) {
    return formatDayShort(a, includeYear);
  }
  if (a.y === last.y) {
    return includeYear
      ? `${MONTHS[a.m]} ${a.d} to ${MONTHS[last.m]} ${last.d}, ${last.y}`
      : `${MONTHS[a.m]} ${a.d} to ${MONTHS[last.m]} ${last.d}`;
  }
  return `${formatDayShort(a, true)} to ${formatDayShort(last, true)}`;
}

export function formatLegendRanges(period: AnalyticsPeriodRange): { current: string; previous: string } {
  const a = parseIsoDay(period.from);
  const bEx = parseIsoDay(period.to);
  const pa = parseIsoDay(period.previousFrom);
  const pbEx = parseIsoDay(period.previousTo);
  if (!a || !bEx || !pa || !pbEx) return { current: '', previous: '' };

  if (isWholeMonths(a, bEx) && isWholeMonths(pa, pbEx)) {
    const curLast = normDay(bEx.y, bEx.m - 1, 1);
    const prevLast = normDay(pbEx.y, pbEx.m - 1, 1);
    const sameMonths = a.m === pa.m && curLast.m === prevLast.m;
    if (sameMonths) {
      return {
        current: formatRangeText(period.from, period.to, { includeYear: true }),
        previous: formatRangeText(period.previousFrom, period.previousTo, { includeYear: true }),
      };
    }
    return {
      current: formatRangeText(period.from, period.to, { includeYear: a.y !== curLast.y }),
      previous: formatRangeText(period.previousFrom, period.previousTo, { includeYear: false }),
    };
  }

  const curLast = normDay(bEx.y, bEx.m, bEx.d - 1);
  const prevLast = normDay(pbEx.y, pbEx.m, pbEx.d - 1);
  const sameCalendarDays = a.m === pa.m && a.d === pa.d && curLast.m === prevLast.m && curLast.d === prevLast.d;
  return {
    current: formatRangeText(period.from, period.to, { includeYear: sameCalendarDays || a.y !== curLast.y }),
    previous: formatRangeText(period.previousFrom, period.previousTo, {
      includeYear: sameCalendarDays || prevLast.y !== a.y,
    }),
  };
}

export function formatPeriodComparison(period: AnalyticsPeriodRange): string {
  const a = parseIsoDay(period.from);
  const bEx = parseIsoDay(period.to);
  const pa = parseIsoDay(period.previousFrom);
  const pbEx = parseIsoDay(period.previousTo);
  if (!a || !bEx) return '';

  const current = formatRangeText(period.from, period.to, { includeYear: true });
  if (!pa || !pbEx) return current;

  if (isWholeMonths(a, bEx) && isWholeMonths(pa, pbEx)) {
    const curLast = normDay(bEx.y, bEx.m - 1, 1);
    const prevLast = normDay(pbEx.y, pbEx.m - 1, 1);
    const singlePrev = pa.y === prevLast.y && pa.m === prevLast.m;
    const sameMonthSpan = a.m === pa.m && curLast.m === prevLast.m;
    const includePrevYear = sameMonthSpan || (singlePrev && pa.y !== a.y);
    const previous = formatRangeText(period.previousFrom, period.previousTo, { includeYear: includePrevYear });
    return `${current}, compared with ${previous}`;
  }

  const curLast = normDay(bEx.y, bEx.m, bEx.d - 1);
  const prevLast = normDay(pbEx.y, pbEx.m, pbEx.d - 1);
  const sameCalendarDays = a.m === pa.m && a.d === pa.d && curLast.m === prevLast.m && curLast.d === prevLast.d;
  const includePrevYear = sameCalendarDays || prevLast.y !== a.y;
  const previous = formatRangeText(period.previousFrom, period.previousTo, { includeYear: includePrevYear });
  return `${current}, compared with ${previous}`;
}

export function chooseBucket(key: NumberKey, from: string, to: string): AnalyticsBucket {
  const fromDay = parseIsoDay(from);
  const lastDay = parseIsoDay(addIsoDays(to, -1));
  const days = diffIsoDays(from, to);
  if (!fromDay || !lastDay || days <= 0) return 'month';

  const monthsTouched = (lastDay.y - fromDay.y) * 12 + (lastDay.m - fromDay.m) + 1;
  if (isRateNumber(key) && monthsTouched >= 3) return 'month';
  if (days <= 14) return 'day';
  if (days <= 100) return 'week';
  return 'month';
}

export function buildBuckets(from: string, to: string, bucket: AnalyticsBucket): { from: string; to: string }[] {
  const totalDays = diffIsoDays(from, to);
  if (totalDays <= 0) return [];

  if (bucket === 'day') {
    const out: { from: string; to: string }[] = [];
    for (let i = 0; i < totalDays; i++) {
      out.push({ from: addIsoDays(from, i), to: addIsoDays(from, i + 1) });
    }
    return out;
  }

  if (bucket === 'week') {
    const out: { from: string; to: string }[] = [];
    let cursor = from;
    while (diffIsoDays(cursor, to) > 0) {
      const remaining = diffIsoDays(cursor, to);
      if (remaining < 4 && out.length > 0) {
        out[out.length - 1] = { from: out[out.length - 1].from, to };
        break;
      }
      const next = remaining <= 7 ? to : addIsoDays(cursor, 7);
      out.push({ from: cursor, to: next });
      cursor = next;
    }
    return out;
  }

  const fromDay = parseIsoDay(from);
  const lastDay = parseIsoDay(addIsoDays(to, -1));
  if (!fromDay || !lastDay) return [];
  const count = (lastDay.y - fromDay.y) * 12 + (lastDay.m - fromDay.m) + 1;
  const out: { from: string; to: string }[] = [];
  for (let i = 0; i < count; i++) {
    const monthStart = dayToIso(normDay(fromDay.y, fromDay.m + i, 1));
    const nextMonthStart = dayToIso(normDay(fromDay.y, fromDay.m + i + 1, 1));
    const start = monthStart < from ? from : monthStart;
    const end = nextMonthStart > to ? to : nextMonthStart;
    if (diffIsoDays(start, end) > 0) {
      out.push({ from: start, to: end });
    }
  }
  return out;
}

export function formatBucketTick(from: string, bucket: AnalyticsBucket): string {
  const day = parseIsoDay(from);
  if (!day) return from;
  if (bucket === 'month') return MONTHS[day.m];
  return `${MONTHS[day.m]} ${day.d}`;
}

export function formatBucketHeading(from: string, to: string, bucket: AnalyticsBucket): string {
  const day = parseIsoDay(from);
  if (!day) return from;
  if (bucket === 'month') return `${MONTHS[day.m]} ${day.y}`;
  if (bucket === 'day') return `${MONTHS[day.m]} ${day.d}, ${day.y}`;
  const last = parseIsoDay(addIsoDays(to, -1));
  if (!last) return `Week of ${MONTHS[day.m]} ${day.d}, ${day.y}`;
  if (day.y === last.y) {
    return `${MONTHS[day.m]} ${day.d} to ${MONTHS[last.m]} ${last.d}, ${day.y}`;
  }
  return `${MONTHS[day.m]} ${day.d}, ${day.y} to ${MONTHS[last.m]} ${last.d}, ${last.y}`;
}

function pickWorstName<T extends { name: string; value: number | null }>(
  key: NumberKey,
  rows: readonly T[],
  filtered: boolean,
): string | null {
  if (filtered) return null;
  const withFigure = rows.filter((r): r is T & { value: number } => r.value !== null);
  if (withFigure.length < 2) return null;
  const firstShown = formatBreakdownValue(key, withFigure[0].value);
  const secondShown = formatBreakdownValue(key, withFigure[1].value);
  if (firstShown === secondShown) return null;
  return withFigure[0].name;
}

function typeWorkPhrase(typeName: string, noun: 'work' | 'repairs'): string {
  if (typeName === 'No type') {
    return noun === 'work' ? 'work with no type' : 'repairs with no type';
  }
  return `${typeName.toLowerCase()} ${noun}`;
}

export function buildPaneSentence(
  key: NumberKey,
  garages: readonly AnalyticsGarageRow[],
  issueTypes: readonly AnalyticsIssueTypeRow[],
  filters: { garageFiltered: boolean; categoryFiltered: boolean },
): string {
  const garage = pickWorstName(key, garages, filters.garageFiltered);
  const issueType = pickWorstName(key, issueTypes, filters.categoryFiltered);
  if (!garage && !issueType) return '';

  if (key === 'closed') {
    if (garage && issueType) return `Most in ${garage}, and mostly ${typeWorkPhrase(issueType, 'work')}.`;
    if (garage) return `Most in ${garage}.`;
    return `Mostly ${typeWorkPhrase(issueType!, 'work')}.`;
  }

  const lead: Record<Exclude<NumberKey, 'closed'>, string> = {
    days: 'Slowest',
    ontime: 'Late most often',
    spend: 'Most spent',
    repeat: 'Most common',
    first: 'Needs a second try most',
    replaced: 'Most fitted',
    ai: 'Used least',
  };

  if (garage && issueType) return `${lead[key]} in ${garage}, and on ${typeWorkPhrase(issueType, 'repairs')}.`;
  if (garage) return `${lead[key]} in ${garage}.`;
  return `${lead[key]} on ${typeWorkPhrase(issueType!, 'repairs')}.`;
}

export function canStillComeBackNote(
  key: NumberKey,
  periodTo: string,
  repeatDays: number | undefined,
  now: Date = new Date(),
): string | null {
  if ((key !== 'first' && key !== 'replaced') || !repeatDays || repeatDays <= 0) return null;
  const cutoff = addIsoDays(manilaTodayIso(now), -repeatDays);
  if (!cutoff || periodTo <= cutoff) return null;
  return `Repairs from the last ${repeatDays} days can still come back.`;
}

export function buildDrillHref(
  key: NumberKey,
  period: Pick<AnalyticsPeriodRange, 'from' | 'to'>,
  filters: { garageId?: string | null; categoryId?: string | null; model?: string | null },
): string | null {
  if (key === 'ai') return null;

  const params = new URLSearchParams();
  params.set('period', 'custom');
  params.set('from', period.from);
  params.set('to', period.to);
  if (filters.garageId) params.set('garageId', filters.garageId);
  if (filters.categoryId) params.set('categoryId', filters.categoryId);
  if (filters.model) params.set('model', filters.model);

  let reportPath = '/reports/completed-repairs';
  switch (key) {
    case 'closed':
    case 'replaced':
      break;
    case 'days':
      params.set('sort', 'turnaroundDays');
      params.set('dir', 'desc');
      break;
    case 'ontime':
      params.set('dueResult', 'LATE');
      break;
    case 'repeat':
      params.set('repeatRepair', 'yes');
      break;
    case 'first':
      params.set('fixedFirstTime', 'no');
      break;
    case 'spend':
      reportPath = '/reports/repair-costs';
      params.set('group', 'month');
      break;
  }

  return `${reportPath}?${params.toString()}`;
}

/** `/vrms/ai/outcomes` includes both ends, so exclusive `to` (Manila 00:00) loses 1 ms. */
export function outcomesRange(period: Pick<AnalyticsPeriodRange, 'from' | 'to'>): { from: string; to: string } {
  const fromMs = Date.parse(`${period.from}T00:00:00.000+08:00`);
  const toExclusiveMs = Date.parse(`${period.to}T00:00:00.000+08:00`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toExclusiveMs)) {
    return { from: period.from, to: period.to };
  }
  return {
    from: new Date(fromMs).toISOString(),
    to: new Date(toExclusiveMs - 1).toISOString(),
  };
}
