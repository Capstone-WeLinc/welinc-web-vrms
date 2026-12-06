import api from './axios';

// ── Per issue suggestions (spec 0042, AC-10 to AC-11, AC-27) ──────────────

export type AiFlagReason = 'WRONG_PROBLEM' | 'WRONG_PARTS' | 'TOO_VAGUE' | 'UNSAFE' | 'OTHER';

export interface AiSuggestion {
  id: string;
  kind: 'KNOWN_FIX' | 'AI_GUESS';
  matchPercent: number | null;
  entry: { id: string; name: string; stepCount: number; parts: { name: string; quantity: number }[]; safetyNote: string | null } | null;
  /** Hidden after a safety flag or a review: no notes and no guess come with it. */
  hidden: 'SAFETY' | 'REVIEW' | null;
  notes: string[];
  guess: { causes: string[]; parts: { partName: string; estCostPhp: number | null }[]; hours: number | null; safetyNote: string | null } | null;
  myFlag: { reason: AiFlagReason; note: string | null } | null;
}

export interface TicketSuggestions {
  aiUsable: boolean;
  pausedUntil: string | null;
  issues: { issueId: string; state: 'READY' | 'PENDING' | 'STALE' | 'NONE'; suggestion: AiSuggestion | null }[];
}

export type IssueSuggestion = TicketSuggestions['issues'][number];

// quiet throughout the read and "shown": the ticket works without AI, so nothing here may toast
export async function getSuggestions(ticketId: string): Promise<TicketSuggestions> {
  return (await api.get<TicketSuggestions>(`/vrms/ai/tickets/${ticketId}/suggestions`, { quiet: true })).data;
}

/** A manual run for one issue, or every issue without an id (spec 0042, AC-12). It answers when done. */
export async function runSuggestions(ticketId: string, issueId?: string) {
  await api.post(`/vrms/ai/tickets/${ticketId}/suggestions`, { issueId }, { quiet: true });
}

export async function markSuggestionShown(id: string) {
  await api.post(`/vrms/ai/suggestions/${id}/shown`, undefined, { quiet: true });
}

export async function flagSuggestion(id: string, reason: AiFlagReason, note?: string) {
  await api.put(`/vrms/ai/suggestions/${id}/flag`, { reason, note });
}

export async function unflagSuggestion(id: string) {
  await api.delete(`/vrms/ai/suggestions/${id}/flag`);
}
