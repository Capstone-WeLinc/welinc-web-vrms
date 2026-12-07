import type { EntryUsage, TrendBucket, UsagePeriod } from '../../../lib/api/knowledgeApi';
import { formatCalendarDay } from '../../../lib/utils/format';

export type UsageHighlight = 'fixed' | 'cameBack' | null;

export const USAGE_PERIODS: { value: UsagePeriod; label: string }[] = [
  { value: '30d', label: 'Last 30 days' },
  { value: '3m', label: 'Last 3 months' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'ytd', label: 'This year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom range' },
];

/** A custom range only goes to the server when both days are real and `from` is not after `to`. */
export function isUsableRange(from: string, to: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to;
}

/** The four funnel steps; an older server without `funnel` still gives the first three and a dash for the last. */
export function funnelSteps(usage: EntryUsage) {
  const f = usage.funnel;
  const followed = f?.followedToEnd ?? usage.followed.count;
  const fixed = f?.fixedFirstTime ?? usage.fixedFirstTimeCount ?? null;
  return {
    suggested: f?.suggested ?? usage.suggested,
    picked: f?.picked ?? usage.picked,
    skipped: f?.skipped ?? usage.skipped,
    followed,
    stoppedEarly: f?.stoppedEarly ?? Math.max(0, usage.picked - followed),
    fixed,
    cameBack: f?.cameBack ?? (fixed == null ? null : Math.max(0, followed - fixed)),
  };
}

const UTC_MONTH_SHORT = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const UTC_MONTH_SHORT_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const UTC_MONTH_LONG_YEAR = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function parseCalendarStart(start: string) {
  return new Date(`${start.slice(0, 10)}T12:00:00Z`);
}

/** Heading for the trend bar chart from the backend's bucket size. */
export function trendHeading(bucket: TrendBucket): string {
  if (bucket === 'day') return 'Uses per day';
  if (bucket === 'week') return 'Uses per week';
  return 'Uses per month';
}

/** Axis label for one bar: `Nov 7` for day/week, `Nov` or `Nov 2025` for month when spanning years. */
export function formatBarLabel(start: string, bucket: TrendBucket, spansYears: boolean): string {
  const date = parseCalendarStart(start);
  if (!Number.isFinite(date.getTime())) return start;
  if (bucket === 'month') {
    return (spansYears ? UTC_MONTH_SHORT_YEAR : UTC_MONTH_SHORT).format(date);
  }
  return formatCalendarDay(start, date);
}

/** Full date for the hover tooltip and accessible label of one bar. */
export function formatBarTooltipDate(start: string, bucket: TrendBucket): string {
  const date = parseCalendarStart(start);
  if (!Number.isFinite(date.getTime())) return start;
  if (bucket === 'month') return UTC_MONTH_LONG_YEAR.format(date);
  // Passing a different year forces formatCalendarDay to include the year (`Nov 7, 2026`).
  const otherYear = new Date(Date.UTC(date.getUTCFullYear() + 1, 0, 15, 12));
  const fullDay = formatCalendarDay(start, otherYear);
  return bucket === 'week' ? `Week of ${fullDay}` : fullDay;
}

/** Show a label on every Nth bar so dense ranges (e.g. 30 days) never overlap. */
export function barLabelStep(count: number, wideLabels: boolean): number {
  const maxLabels = wideLabels ? 6 : 12;
  if (count <= maxLabels) return 1;
  return Math.ceil(count / 6);
}

/** One bar per bucket (day, week or month): "didn't come back" below "came back", scaled to the busiest bar. */
export function monthBars(trend: EntryUsage['trend'], bucket: TrendBucket = 'month') {
  const peak = Math.max(1, ...trend.map((t) => t.uses));
  const years = new Set(trend.map((t) => (t.start || t.month).slice(0, 4)));
  const spansYears = years.size > 1;
  const step = barLabelStep(trend.length, bucket === 'month' && spansYears);
  return {
    peak,
    bars: trend.map((t, index) => {
      const start = t.start || `${t.month}-01`;
      const cameBack = t.cameBack ?? Math.max(0, t.uses - t.fixedFirstTime);
      const fixed = t.uses - cameBack;
      return {
        key: start,
        start,
        month: t.month,
        label: formatBarLabel(start, bucket, spansYears),
        showLabel: index % step === 0,
        tooltipDate: formatBarTooltipDate(start, bucket),
        uses: t.uses,
        fixed,
        cameBack,
        height: (t.uses / peak) * 100,
        backShare: t.uses === 0 ? 0 : (cameBack / t.uses) * 100,
      };
    }),
  };
}

/** Heading line for one row in "Steps mechanics changed on tickets". */
export function ticketChangeHeading(kind: 'ADDED' | 'REWORDED', tickets: number) {
  const verb = kind === 'ADDED' ? 'Added' : 'Reworded';
  return `${verb} on ${tickets === 1 ? '1 ticket' : `${tickets} tickets`}`;
}

/** `REP-20261003-4KQ7` becomes `4KQ7` for the second ticket of a pair. */
export const shortNumber = (repairNumber: string) => repairNumber.split('-').pop() ?? repairNumber;

export const dayWord = (n: number) => (n === 1 ? '1 day' : `${n} days`);
