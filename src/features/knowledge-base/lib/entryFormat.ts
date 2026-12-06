import type { EntryStats } from '../../../lib/api/knowledgeApi';
import { dayKey, formatHours } from '../../../lib/utils/format';

const daysFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 });

/** `YYYY-MM-DD` in local time (design.md). */
export function formatDay(value: string) {
  return dayKey(value);
}

/** Typical work time (AC-13): the median from 3 or more repairs, else the typed estimate. */
export function workTime(stats: Pick<EntryStats, 'typicalHours' | 'hoursSamples' | 'estimatedHours'>) {
  if (stats.typicalHours != null) return { value: formatHours(stats.typicalHours), label: `From ${stats.hoursSamples} repairs` };
  if (stats.estimatedHours != null) return { value: formatHours(stats.estimatedHours), label: 'Estimate' };
  return null;
}

/** `1 day`, `2.5 days` */
export function formatDays(days: number) {
  return days === 1 ? '1 day' : `${daysFormat.format(days)} days`;
}
