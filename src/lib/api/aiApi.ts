import { isAxiosError } from 'axios';
import api from './axios';

// ── Per issue suggestions (spec 0042, AC-10 to AC-11, AC-27) ──────────────

export type AiFlagReason = 'WRONG_PROBLEM' | 'WRONG_PARTS' | 'TOO_VAGUE' | 'UNSAFE' | 'OTHER';

export const AI_FLAG_REASONS: { value: AiFlagReason; label: string }[] = [
  { value: 'WRONG_PROBLEM', label: 'Wrong problem' },
  { value: 'WRONG_PARTS', label: 'Wrong parts' },
  { value: 'TOO_VAGUE', label: 'Too vague' },
  { value: 'UNSAFE', label: 'Unsafe' },
  { value: 'OTHER', label: 'Other' },
];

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

// ── To review: flags and drafts (spec 0042, AC-20, AC-27) ─────────────────

/** The payload of an `AI_FLAGS` review row. Costs are never sent here. */
export interface AiFlagPayload {
  suggestionId: string;
  /** Null when the ticket is not one this person may read (another garage): no link, no number. */
  ticketId: string | null;
  repairNumber: string | null;
  issueText: string;
  kind: AiSuggestion['kind'];
  notes: string[] | null;
  guess: AiSuggestion['guess'];
  flags: { reason: AiFlagReason; note: string | null; userName: string; createdAt: string }[];
}

/** The payload of an `AI_DRAFTS` review row. */
export interface AiDraftPayload {
  entryId: string;
  usedIssueIds: string[];
  totalWithNotes: number;
}

/** KEEP shows the AI part again; HIDE keeps it hidden. Both resolve the open flags. */
export async function reviewSuggestionFlags(id: string, decision: 'KEEP' | 'HIDE') {
  await api.post(`/vrms/ai/suggestions/${id}/review`, { decision });
}

/** Draft with AI: a never published guide from the issues' checked fix notes. */
export async function draftGuide(issueIds: string[]) {
  return (await api.post<AiDraftPayload>('/vrms/ai/drafts', { issueIds }, { quiet: true })).data;
}

/** The guide of the 409 DRAFT_EXISTS body, or null for any other error. */
export function getExistingDraft(err: unknown): string | null {
  if (!isAxiosError<{ code?: string; entryId?: string }>(err) || err.response?.data?.code !== 'DRAFT_EXISTS') return null;
  return err.response.data.entryId ?? null;
}

/** Where each step of an AI draft came from. */
export interface AiDraftSources {
  published: boolean;
  usedIssueIds: string[];
  totalWithNotes: number;
  steps: { position: number; text: string; sources: { issueId: string; ticketId: string; repairNumber: string; issueText: string }[] }[];
}

/** 404 for a guide that was not drafted with AI. */
export async function getDraftSources(entryId: string) {
  return (await api.get<AiDraftSources>(`/vrms/ai/drafts/${entryId}`, { quiet: true })).data;
}

/** Whether AI can run now, for buttons outside a ticket (spec 0042, AC-3). */
export async function getAiStatus() {
  return (await api.get<{ aiUsable: boolean; pausedUntil: string | null }>('/vrms/ai/status', { quiet: true })).data;
}

// ── Typing hints and warnings (spec 0042, AC-15, AC-16) ───────────────────

export const HINT_MIN_CHARS = 12;
export const HINT_TEXT_MAX = 500;

export interface HintsRequest {
  text: string;
  vehicleId?: string;
  ticketId?: string;
  issueId?: string;
  /** The issues above this one on an unsaved form, in order. */
  draftIssues?: string[];
}

interface HintedIssue {
  ticketId: string;
  repairNumber: string;
  issue: number;
}

export interface IssueHintsResult {
  /** False when the guides were matched by words, with no percentage. */
  meaning: boolean;
  knownFixes: { entryId: string; name: string; match: number | null }[];
  alreadyListed: number[];
  alreadyOpen: HintedIssue[];
  repeat: (HintedIssue & { daysAgo: number })[];
}

/** A guide the hints showed, sent with the save (spec 0044, AC-38). */
export interface FixOffer {
  entryId: string;
  rank: number;
  source: 'AI' | 'WORD_SEARCH';
  surface: 'AI_TYPING';
}

export async function getIssueHints(body: HintsRequest, signal?: AbortSignal) {
  return (await api.post<IssueHintsResult>('/vrms/ai/hints', body, { quiet: true, signal })).data;
}
