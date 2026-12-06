import type { KnowledgeEntrySummary, Offer } from '../../../lib/api/knowledgeApi';
import { formatHours } from '../../../lib/utils/format';

/** "78% fixed first time, about 2.5 h" */
export function matchLine({ fixedFirstTime, usualHours }: Pick<KnowledgeEntrySummary, 'fixedFirstTime' | 'usualHours'>) {
  const result = fixedFirstTime == null ? 'Not enough uses yet' : `${fixedFirstTime}% fixed first time`;
  return usualHours == null ? result : `${result}, about ${formatHours(usualHours)}`;
}

export function matchOffers(matches: { id: string }[], firstRank = 1): Offer[] {
  return matches.map((m, i) => ({ entryId: m.id, rank: firstRank + i, source: 'WORD_SEARCH', surface: 'TICKET_PANEL' }));
}

/** The word matches that fill the places the AI's match leaves, without repeating it (spec 0044, AC-36). */
export function fillMatches<T extends { id: string }>(matches: T[], aiEntryId: string | undefined, places = 3): T[] {
  return aiEntryId ? matches.filter((m) => m.id !== aiEntryId).slice(0, places - 1) : matches.slice(0, places);
}

const recorded = new Set<string>();

/** True the first time this issue shows this ranking; opening the panel again records nothing. */
export function shouldRecord(issueId: string, matches: { id: string }[]) {
  const key = `${issueId}:${matches.map((m) => m.id).join(',')}`;
  if (recorded.has(key)) return false;
  recorded.add(key);
  return true;
}

/** The newer version a linked issue can move to, or null. */
export function newerVersion({ knowledgeVersion, knowledgeLatestVersion }: { knowledgeVersion?: number | null; knowledgeLatestVersion?: number | null }) {
  return knowledgeVersion != null && knowledgeLatestVersion != null && knowledgeLatestVersion > knowledgeVersion ? knowledgeLatestVersion : null;
}

/** "Parts: master cylinder, DOT 3 fluid ×2" */
export function partsLine(parts: { name: string; quantity: number }[]) {
  return parts.map((p) => (p.quantity > 1 ? `${p.name} ×${p.quantity}` : p.name)).join(', ');
}
