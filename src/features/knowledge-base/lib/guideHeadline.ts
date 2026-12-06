import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';

type Headline = NonNullable<KnowledgeEntryDetail['headline']>;

/** What "didn't come back" means; the number of days is the repeat repair window when the server sends it. */
export function didntComeBackHelp(days?: number) {
  return `The truck didn’t come back for the same issue${days ? ` within ${days} days` : ' within the repeat repair window'}.`;
}

/** `18 of 23 trucks, within 30 days`; falls back to what the server sent. */
export function headlineCounts(h: Headline) {
  const fixed = h.fixedFirstTimeCount ?? h.fixedFirstTime;
  const rated = h.ratedUses ?? h.uses;
  return `${fixed} of ${rated} trucks${h.repeatWindowDays ? `, within ${h.repeatWindowDays} days` : ''}`;
}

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
