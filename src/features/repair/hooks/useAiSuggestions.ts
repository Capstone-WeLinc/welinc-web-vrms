import { useCallback, useEffect, useState } from 'react';
import { getSuggestions, markSuggestionShown, type AiSuggestion, type IssueSuggestion, type TicketSuggestions } from '../../../lib/api/aiApi';
import { recordOffers } from '../../../lib/api/knowledgeApi';

const POLL_MS = 5000;
const POLL_FOR_MS = 120_000;

/**
 * A ticket's AI suggestions (spec 0042, AC-10a): polled every 5 s while one is being made, for at most
 * 2 minutes. A failed read or unusable AI leaves nothing, and the ticket works as before (AC-14).
 */
export function useAiSuggestions(ticketId: string, updatedAt: string, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ ticketId: string; data: TicketSuggestions } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const until = Date.now() + POLL_FOR_MS;
    const load = () =>
      getSuggestions(ticketId)
        .then((data) => {
          if (cancelled) return;
          setLoaded({ ticketId, data });
          const waiting = data.aiUsable && data.issues.some((i) => i.state === 'PENDING' || i.state === 'STALE');
          if (waiting && Date.now() < until) timer = setTimeout(load, POLL_MS);
        })
        .catch(() => {
          if (!cancelled) setLoaded(null);
        });
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ticketId, updatedAt, enabled, attempt]);

  const read = enabled && loaded?.ticketId === ticketId ? loaded.data : null;
  const data = read?.aiUsable ? read : null;
  const byIssue = new Map<string, IssueSuggestion>((data?.issues ?? []).map((i) => [i.issueId, i]));
  // Null until a read lands: the manual run buttons stay away rather than guess why AI is off
  const status = read ? { aiUsable: read.aiUsable, pausedUntil: read.pausedUntil } : null;
  return { byIssue, status, reload: useCallback(() => setAttempt((n) => n + 1), []) };
}

const seen = new Set<string>();

/**
 * Stamps a suggestion once it is on screen, and records a known fix match as an offer (spec 0042,
 * AC-10b). `visible` must already mean the viewer may link on this issue.
 */
export function useShownSuggestion(issueId: string, suggestion: AiSuggestion | null, visible: boolean) {
  const id = suggestion?.id;
  const entryId = suggestion?.kind === 'KNOWN_FIX' ? suggestion.entry?.id : undefined;
  useEffect(() => {
    if (!visible || !id || seen.has(id)) return;
    seen.add(id);
    void markSuggestionShown(id).catch(() => {});
    if (entryId) void recordOffers(issueId, [{ entryId, rank: 1, source: 'AI', surface: 'AI_SUGGESTION' }]).catch(() => {});
  }, [issueId, id, entryId, visible]);
}
