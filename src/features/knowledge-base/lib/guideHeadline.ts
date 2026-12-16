import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { formatShortDate } from '../../../lib/utils/format';

/** "Last used Dec 3", or "Not used yet" when no repair used the guide. */
export function lastUsedLine(lastUsedAt: string | null | undefined) {
  return lastUsedAt ? `Last used ${formatShortDate(lastUsedAt)}` : 'Not used yet';
}

export const USED_HELP = 'Closed repairs that used this guide in the last 12 months.';

/** The yearly check line and the other warnings, split so the page can show them as separate rows. */
export function reviewLines(entry: Pick<KnowledgeEntryDetail, 'needsReview'>) {
  const list = entry.needsReview ?? [];
  return {
    dueSince: list.find((r) => r.code === 'REVIEW_DATE')?.since ?? null,
    others: list.filter((r) => r.code !== 'REVIEW_DATE' && r.code !== 'UNSAFE'),
  };
}

export const GUIDE_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'usage', label: 'Usage' },
  { id: 'history', label: 'History' },
] as const;
export type GuideTab = (typeof GUIDE_TABS)[number]['id'];
