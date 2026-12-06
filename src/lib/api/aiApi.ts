import { isAxiosError } from 'axios';
import api from './axios';

// Spec 0013: AI diagnosis lives in backend-vrms at /vrms/ai. Shapes are camelCase.

export interface RecommendedPart {
  partName: string;
  /** Null without ticket.costs.view, or when no past part matches the name. */
  estCostPhp: number | null;
}

export interface DiagnosisResult {
  summary: string;
  predictedCategory: string;
  predictedPriority: string;
  estimatedHours: number;
  probableCauses: string[];
  recommendedParts: RecommendedPart[];
  safetyNote: string;
}

export interface SimilarCase {
  issueId: string;
  ticketId: string;
  repairNumber: string;
  description: string;
  /** 0 to 1. */
  similarity: number;
}

export interface HistoryItem {
  ticketId: string;
  repairNumber: string;
  status: string;
  closedAt: string | null;
  issues: string[];
}

export interface Diagnosis {
  id: string;
  ticketId: string;
  createdAt: string;
  model: string;
  confidence: 'High' | 'Moderate' | 'Low';
  latencyMs: number;
  symptom: string;
  similar: SimilarCase[];
  vehicleHistory: HistoryItem[];
  result: DiagnosisResult;
}

export interface DiagnosisFeedback {
  helpful: boolean;
  rating?: number;
  comment?: string;
}

// quiet: the panel shows AI_UNAVAILABLE itself, so no "sign in service" toast for its 503
export async function runDiagnosis(ticketId: string): Promise<Diagnosis> {
  const response = await api.post<Diagnosis>(`/vrms/ai/tickets/${ticketId}/diagnoses`, undefined, { quiet: true });
  return response.data;
}

export async function getLatestDiagnosis(ticketId: string): Promise<Diagnosis | null> {
  const response = await api.get<{ data: Diagnosis | null }>(`/vrms/ai/tickets/${ticketId}/diagnoses/latest`, { quiet: true });
  return response.data.data;
}

/** Stores or replaces the caller's one rating of a diagnosis. */
export async function sendDiagnosisFeedback(diagnosisId: string, feedback: DiagnosisFeedback) {
  await api.put(`/vrms/ai/diagnoses/${diagnosisId}/feedback`, feedback, { quiet: true });
}

/** The `code` and `retryAfterSeconds` of an AI error body, such as AI_UNAVAILABLE or AI_RATE_LIMITED. */
export function getAiError(err: unknown): { code?: string; retryAfterSeconds?: number } {
  if (!isAxiosError<{ code?: string; retryAfterSeconds?: number }>(err)) return {};
  return { code: err.response?.data?.code, retryAfterSeconds: err.response?.data?.retryAfterSeconds };
}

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

export async function markSuggestionShown(id: string) {
  await api.post(`/vrms/ai/suggestions/${id}/shown`, undefined, { quiet: true });
}

export async function flagSuggestion(id: string, reason: AiFlagReason, note?: string) {
  await api.put(`/vrms/ai/suggestions/${id}/flag`, { reason, note });
}

export async function unflagSuggestion(id: string) {
  await api.delete(`/vrms/ai/suggestions/${id}/flag`);
}
