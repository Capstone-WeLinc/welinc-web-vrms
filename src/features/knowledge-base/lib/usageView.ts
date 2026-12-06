import type { EntryUsage, UsagePeriod } from '../../../lib/api/knowledgeApi';

export const USAGE_PERIODS: { value: UsagePeriod; label: string }[] = [
  { value: '30d', label: 'Last 30 days' },
  { value: '3m', label: 'Last 3 months' },
  { value: '12m', label: 'Last 12 months' },
  { value: 'ytd', label: 'This year' },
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

/** One bar per month: the stack of "didn't come back" below "came back", scaled to the busiest month. */
export function monthBars(trend: EntryUsage['trend']) {
  const peak = Math.max(1, ...trend.map((t) => t.uses));
  return {
    peak,
    bars: trend.map((t) => {
      const cameBack = t.cameBack ?? Math.max(0, t.uses - t.fixedFirstTime);
      const fixed = t.uses - cameBack;
      return { month: t.month, uses: t.uses, fixed, cameBack, height: (t.uses / peak) * 100, backShare: t.uses === 0 ? 0 : (cameBack / t.uses) * 100 };
    }),
  };
}

/** `REP-20261003-4KQ7` becomes `4KQ7` for the second ticket of a pair. */
export const shortNumber = (repairNumber: string) => repairNumber.split('-').pop() ?? repairNumber;

export const dayWord = (n: number) => (n === 1 ? '1 day' : `${n} days`);
