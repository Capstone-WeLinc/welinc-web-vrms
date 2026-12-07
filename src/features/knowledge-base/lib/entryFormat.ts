import type { EntryStats } from '../../../lib/api/knowledgeApi';
import { formatHours, formatShortDate } from '../../../lib/utils/format';

const daysFormat = new Intl.NumberFormat('en-PH', { maximumFractionDigits: 1 });

/** `Nov 30`, or `Nov 30, 2025` outside this year (design.md). */
export function formatDay(value: string) {
  return formatShortDate(value);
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

/** `2 h 15 min`, `45 min`, `3 h`: whole minutes, for the guide header's average time. */
export function formatHoursMinutes(hours: number) {
  const total = Math.round(hours * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}
