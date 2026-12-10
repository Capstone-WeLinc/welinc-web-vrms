import type { AuditChange, RepairStatus } from '../../types';
import api from './axios';
import { getApiErrorStatus } from './errors';
import { refreshNavCounts } from '../navCounts';

// Spec 0007: the knowledge base in welinc-backend-vrms (/vrms/knowledge).

export type KnowledgeEntryStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';
export type RepairPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type EntryStatusFilter = KnowledgeEntryStatus | 'ALL';
export type EntrySort = 'used' | 'lowest_rate' | 'name' | 'updated' | 'seen';
/** The search adds Best match (AC-8). */
export type SearchSort = EntrySort | 'best';
/** The usage presets; `custom` sends the day range instead of a period. */
export type UsagePeriod = '30d' | '3m' | '12m' | 'ytd' | 'all' | 'custom';
export type TrendBucket = 'day' | 'week' | 'month';
export interface UsageRange {
  period: UsagePeriod;
  /** `YYYY-MM-DD`, used only for `custom`. */
  from: string;
  to: string;
}
export type EntryView = 'needs-review' | 'drafts' | 'inactive';

export interface IssueCategory {
  id: string;
  name: string;
  description: string | null;
  /** Spec 0030, AC-4: usual shop hours for its issues; null adds nothing to a due date. */
  fixHours: number | null;
  isActive: boolean;
  sortOrder: number;
  /** Entries in every status. */
  entryCount: number;
  updatedAt: string;
}

export interface KnowledgeEntrySummary {
  id: string;
  name: string;
  category: { id: string; name: string };
  status: KnowledgeEntryStatus;
  symptoms: string;
  estimatedHours: number | null;
  updatedAt: string;
  seenCount: number;
  lastSeenAt: string | null;
  /** Median hours over 3 or more samples, else null. */
  typicalHours: number | null;
  /** Editors only. */
  typicalCost?: number | null;
  // Spec 0044 (AC-7, AC-13)
  version: number | null;
  component: { id: string; name: string } | null;
  /** Up to the labels of its truck models, then the plates of pinned trucks (retired ones left out). */
  appliesTo: { models: string[]; plates: string[] };
  /** Whole percent fixed first time, or null below the minimum number of uses. */
  fixedFirstTime: number | null;
  /** The counts behind the percent, and the repeat window; older servers leave them out. */
  fixedFirstTimeCount?: number;
  ratedUses?: number;
  repeatWindowDays?: number;
  usualHours: number | null;
  symptom: string;
  partNames: string[];
  /** Search only: the symptoms with matched words in <mark>, everything else HTML escaped. */
  highlight?: string | null;
  /** Editors only: the first reason in words. */
  needsReview?: string | null;
  hasDraft?: boolean;
}

export interface TruckModelOption {
  key: string;
  make: string;
  model: string;
  label: string;
  count: number;
}

export interface KnowledgeEntryList {
  data: KnowledgeEntrySummary[];
  /** Editors only. */
  viewCounts?: { needsReview: number; drafts: number; inactive: number };
  truckModels: TruckModelOption[];
  total: number;
  /** Entries in any status (Active only for a mechanic), to tell an empty library from no match. */
  libraryTotal: number;
  /** Entries per category id under the current status filter. */
  categoryCounts: Record<string, number>;
}

export interface EntryStats {
  seenCount: number;
  lastSeenAt: string | null;
  typicalHours: number | null;
  hoursSamples: number;
  estimatedHours: number | null;
  typicalDays: number | null;
  /** Editors only. */
  typicalCost?: number | null;
}

export interface EntryPartLine {
  id: string;
  position: number;
  name: string;
  quantity: number;
  partNumber: string | null;
  /** Editors and cost holders only. */
  estimatedUnitCost?: number | null;
}

export interface AppliesTo {
  /** `years` is a ready phrase such as "2016 to 2022"; older servers leave it out. */
  truckModels: { make: string; model: string; label: string; years?: string | null }[];
  trucks: { vehicleId: string; plate: string; model: string; retired: boolean }[];
}

export interface EntryDraftSummary {
  baseVersion: number;
  /** Who started the draft; never changes. */
  authorId: string | null;
  /** Who saved it last. */
  updatedByName: string | null;
  updatedByEmail: string;
  updatedAt: string;
}

/** What a draft or a version holds: the editable part of a guide. */
export type EntryContent = Pick<
  KnowledgeEntryDetail,
  'name' | 'category' | 'component' | 'suggestedPriority' | 'estimatedHours' | 'safetyNotes' | 'symptoms' | 'descriptionTemplate' | 'steps' | 'parts' | 'appliesTo'
>;

export interface EntryDraft extends EntryDraftSummary {
  entryId: string;
  highlightStep: number | null;
  content: EntryContent;
}

export interface KnowledgeEntryDetail {
  id: string;
  name: string;
  category: { id: string; name: string; isActive: boolean };
  status: KnowledgeEntryStatus;
  symptoms: string;
  descriptionTemplate: string | null;
  suggestedPriority: RepairPriority;
  estimatedHours: number | null;
  safetyNotes: string | null;
  steps: { position: number; text: string }[];
  parts: EntryPartLine[];
  /** Null while never published (spec 0044). */
  version: number | null;
  component: { id: string; name: string; isActive: boolean } | null;
  appliesTo: AppliesTo;
  /** Fleet trucks the guide applies to, of `fleet` in all; older servers leave it out. */
  appliesToCount?: { trucks: number; fleet: number };
  /** Editors only: the open draft of the next version. */
  draft?: EntryDraftSummary | null;
  /** Spec 0044, AC-20: the one plain result. */
  headline?: {
    percent: number | null;
    uses: number;
    fixedFirstTime: number;
    minUses: number;
    period: UsagePeriod;
    label: string;
    /** The counts behind the percent and the repeat window; older servers leave them out. */
    fixedFirstTimeCount?: number;
    ratedUses?: number;
    repeatWindowDays?: number;
  };
  /** The red strip while an Unsafe flag is open, for everyone. */
  openUnsafe?: { flaggedAt: string; note: string | null } | null;
  /** Editors only: warnings in words (AC-27). */
  needsReview?: { code: string; text: string; count: number; since: string }[];
  /** Editors only: what Mark reviewed leaves alone. */
  alsoWaiting?: { suggestedChanges: number; feedbackRows: number; unsafeFlags: number } | null;
  stats: EntryStats;
  repeatVehicles: { plate: string; count: number; lastAt: string; make?: string | null; model?: string | null; lastGarage?: string | null }[];
  /** Editors only. */
  recentTickets?: { id: string; repairNumber: string; status: RepairStatus; plate: string; createdAt: string; make?: string | null; model?: string | null; garage?: string | null }[];
  createdByEmail: string;
  updatedByEmail: string;
  /** Who published the latest version; null for a guide never published by a named person. */
  publishedByName?: string | null;
  /** When the latest version was published; null for a never published draft. */
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EntryListParams {
  q?: string;
  categoryId?: string;
  status?: EntryStatusFilter;
  sort?: EntrySort;
  /** "make|model", lowercased: a key from `truckModels`. */
  model?: string;
  view?: EntryView;
  page?: number;
}

export interface SearchParams {
  /** Left out, the system alone narrows the rows. */
  q?: string;
  system?: string;
  model?: string;
  view?: EntryView;
  sort?: SearchSort;
  limit?: number;
  page?: number;
}

export interface KnowledgeSearchResult {
  data: KnowledgeEntrySummary[];
  total: number;
  /** True when spec 0042's meaning rank is merged in. */
  meaning: boolean;
}

/** Typed search over the library (spec 0044, AC-13). */
export async function searchEntries(params: SearchParams): Promise<KnowledgeSearchResult> {
  const response = await api.get<KnowledgeSearchResult>('/vrms/knowledge/search', { params });
  return response.data;
}

export async function getCategories(includeInactive = false): Promise<IssueCategory[]> {
  const response = await api.get<IssueCategory[]>('/vrms/knowledge/categories', {
    params: includeInactive ? { includeInactive: true } : undefined,
  });
  return response.data;
}

export async function getEntries(params: EntryListParams): Promise<KnowledgeEntryList> {
  const response = await api.get<KnowledgeEntryList>('/vrms/knowledge/entries', { params });
  return response.data;
}

/** An Active entry for the repair form picker and the ticket's link Combobox (AC-24). */
export interface EntryOption {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  symptoms: string;
  suggestedPriority: RepairPriority;
  descriptionTemplate: string | null;
  estimatedHours: number | null;
  seenCount: number;
  typicalHours: number | null;
  /** Editors only. */
  typicalCost?: number | null;
}

/** Every Active entry, most seen first. */
export async function getEntryOptions(): Promise<EntryOption[]> {
  const response = await api.get<EntryOption[]>('/vrms/knowledge/entries/options');
  return response.data;
}

export async function getEntry(id: string): Promise<KnowledgeEntryDetail> {
  const response = await api.get<KnowledgeEntryDetail>(`/vrms/knowledge/entries/${id}`);
  return response.data;
}

// ── Editing (AC-16 to AC-23) ──────────────────────────────────────────────

/** The editor's fields. Steps and parts are saved as a full list, positions 1..n. */
export interface EntryFields {
  name: string;
  categoryId: string;
  suggestedPriority: RepairPriority;
  estimatedHours: number | null;
  symptoms: string;
  descriptionTemplate: string | null;
  safetyNotes: string | null;
  steps: string[];
  /** Each kept line sends its id back, so tickets stay linked to it (AC-22). */
  parts: { id?: string; name: string; quantity: number; partNumber: string | null; estimatedUnitCost: number | null }[];
  /** Left out, the server keeps what is there. */
  componentId?: string | null;
  truckModels?: { make?: string; model: string }[];
  vehicleIds?: string[];
}

/** One save on an entry, with every field it changed (spec 0010, the audit log shape). */
export interface EntryChange {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  changes: AuditChange[];
  note: string | null;
  createdAt: string;
}

/** linkIssueIds and suggestionId come from Suggestions (AC-33, AC-35). */
export async function createEntry(
  fields: EntryFields & { publish: boolean; linkIssueIds?: string[]; suggestionId?: string },
) {
  const response = await api.post<{ entry: KnowledgeEntryDetail; linked: number; skipped: number }>(
    '/vrms/knowledge/entries',
    fields,
  );
  return response.data;
}

export async function updateEntry(id: string, fields: EntryFields, lastUpdatedAt: string) {
  const response = await api.patch<KnowledgeEntryDetail>(`/vrms/knowledge/entries/${id}`, { ...fields, lastUpdatedAt });
  return response.data;
}

/** The published guide's open draft, or null when there is none. */
export async function getDraft(id: string): Promise<EntryDraft | null> {
  try {
    return (await api.get<EntryDraft>(`/vrms/knowledge/entries/${id}/draft`)).data;
  } catch (err) {
    if (getApiErrorStatus(err) === 404) return null;
    throw err;
  }
}

/** `lastUpdatedAt` is the draft's own stamp; left out while there is no draft yet. */
export async function saveDraft(id: string, fields: EntryFields, baseVersion: number, lastUpdatedAt?: string) {
  return (await api.put<EntryDraft>(`/vrms/knowledge/entries/${id}/draft`, { ...fields, baseVersion, lastUpdatedAt })).data;
}

export async function discardDraft(id: string) {
  await api.delete(`/vrms/knowledge/entries/${id}/draft`);
}

export async function publishEntry(id: string, lastUpdatedAt: string, note?: string) {
  const response = await api.post<{ id: string; version: number; switchedIssues: number }>(
    `/vrms/knowledge/entries/${id}/publish`,
    { lastUpdatedAt, note },
  );
  refreshNavCounts();
  return response.data;
}

export async function setEntryStatus(id: string, status: KnowledgeEntryStatus, lastUpdatedAt: string) {
  const response = await api.patch<KnowledgeEntryDetail>(`/vrms/knowledge/entries/${id}/status`, { status, lastUpdatedAt });
  return response.data;
}

export async function getEntryChanges(id: string): Promise<EntryChange[]> {
  const response = await api.get<EntryChange[]>(`/vrms/knowledge/entries/${id}/changes`);
  return response.data;
}

export async function createCategory(name: string, description: string | null, fixHours: number | null = null) {
  const response = await api.post<IssueCategory>('/vrms/knowledge/categories', { name, description, fixHours });
  return response.data;
}

export async function updateCategory(
  id: string,
  patch: { name?: string; description?: string | null; fixHours?: number | null; isActive?: boolean; sortOrder?: number },
  lastUpdatedAt: string,
) {
  const response = await api.patch<IssueCategory>(`/vrms/knowledge/categories/${id}`, { ...patch, lastUpdatedAt });
  return response.data;
}

// ── Suggestions (AC-32 to AC-36) ──────────────────────────────────────────

export interface SuggestionGroup {
  issueIds: string[];
  size: number;
  /** Set when every issue in the group shares one category. */
  categoryId: string | null;
  categoryName: string | null;
  /** Newest first. */
  issues: { issueId: string; ticketId: string; repairNumber: string; description: string; resolutionNote: string | null; createdAt: string }[];
}

export type SuggestionKind = 'CHANGE' | 'NEW_ENTRY';

export interface MechanicSuggestion {
  id: string;
  kind: SuggestionKind;
  body: string;
  createdByEmail: string;
  createdAt: string;
  /** The entry a CHANGE is about. */
  entry: { id: string; name: string } | null;
  /** The ticket issue it was suggested from. */
  source: { issueId: string; description: string; ticketId: string; repairNumber: string } | null;
}

export interface SuggestionsResponse {
  groups: SuggestionGroup[];
  suggestions: MechanicSuggestion[];
  openCount: number;
}

export async function getSuggestions(): Promise<SuggestionsResponse> {
  const response = await api.get<SuggestionsResponse>('/vrms/knowledge/suggestions');
  return response.data;
}

/** Open mechanic suggestions only, for the tab badge (AC-36). */
export async function getSuggestionCount(): Promise<number> {
  const response = await api.get<{ openCount: number }>('/vrms/knowledge/suggestions/count');
  return response.data.openCount;
}

export async function createSuggestion(input: { kind: SuggestionKind; body: string; entryId?: string; repairIssueId?: string }) {
  const response = await api.post<{ id: string }>('/vrms/knowledge/suggestions', input);
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

export async function resolveSuggestion(id: string, status: 'ACCEPTED' | 'DISMISSED') {
  const response = await api.patch<{ id: string }>(`/vrms/knowledge/suggestions/${id}`, { status });
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

export async function dismissGroup(issueIds: string[]): Promise<number> {
  const response = await api.post<{ dismissed: number }>('/vrms/knowledge/suggestions/dismiss-group', { issueIds });
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data.dismissed;
}

// ── Feedback (spec 0044, AC-31 to AC-33) ──────────────────────────────────

export type FeedbackKind = 'NOT_FOLLOWED' | 'FLAG';
export type FeedbackReason = 'WRONG_PROBLEM' | 'STEPS_DIDNT_FIT' | 'STEP_MISSING' | 'WRONG_PARTS' | 'TOO_VAGUE' | 'OUT_OF_DATE' | 'UNSAFE' | 'OTHER';

/** The one reason list; Not followed has no Unsafe (Flag does). */
export const FEEDBACK_REASONS: { value: FeedbackReason; label: string }[] = [
  { value: 'WRONG_PROBLEM', label: 'Wrong problem' },
  { value: 'STEPS_DIDNT_FIT', label: 'Steps didn’t fit' },
  { value: 'STEP_MISSING', label: 'Step missing' },
  { value: 'WRONG_PARTS', label: 'Wrong parts' },
  { value: 'TOO_VAGUE', label: 'Too vague' },
  { value: 'OUT_OF_DATE', label: 'Out of date' },
  { value: 'UNSAFE', label: 'Unsafe' },
  { value: 'OTHER', label: 'Other' },
];

export async function sendFeedback(body: { entryId: string; kind: FeedbackKind; reason: FeedbackReason; note?: string; issueId?: string }) {
  await api.post('/vrms/knowledge/feedback', body);
}

// ── Usage (spec 0044, AC-17) ──────────────────────────────────────────────

export interface EntryUsage {
  period: UsagePeriod;
  headline: number | null;
  uses: number;
  suggested: number;
  picked: number;
  skipped: number;
  skipShare: number | null;
  followed: { count: number; of: number; share: number | null };
  notFollowed: { reason: string; count: number }[];
  flags: { reason: string; count: number }[];
  repeatRepairs: {
    count: number;
    links: {
      fromTicketId: string;
      fromNumber: string;
      laterTicketId: string;
      laterNumber: string;
      plate?: string;
      make?: string | null;
      model?: string;
      garage?: string | null;
      backAfterDays?: number;
    }[];
  };
  returnedAtVerify: { count: number; of: number };
  trendBucket: TrendBucket;
  trend: { start: string; month: string; uses: number; fixedFirstTime: number; cameBack?: number }[];
  /** The days counted (ISO); `to` is null while the range runs to today. Older servers leave these out. */
  range?: { from: string | null; to: string | null };
  repeatWindowDays?: number;
  fixedFirstTimeCount?: number;
  ratedUses?: number;
  funnel?: { suggested: number; picked: number; skipped: number; followedToEnd: number; stoppedEarly: number; fixedFirstTime: number; cameBack: number };
  /** Every group on this guide's tickets; `inReview` once it reached the threshold. */
  ticketChanges: (TicketChangeGroup & { decided: boolean; inReview: boolean })[];
}

export async function getEntryUsage(id: string, range: UsageRange): Promise<EntryUsage> {
  const params = range.period === 'custom' ? { from: range.from, to: range.to } : { period: range.period };
  return (await api.get<EntryUsage>(`/vrms/knowledge/entries/${id}/usage`, { params })).data;
}

// ── To review (spec 0044, AC-27 to AC-30) ─────────────────────────────────

export type ReviewType = 'NEEDS_REVIEW' | 'FROM_MECHANICS' | 'TICKET_CHANGES' | 'RECURRING' | 'AI_FLAGS' | 'AI_DRAFTS';

export interface ReviewRow {
  type: ReviewType;
  key: string;
  entryId: string | null;
  title: string;
  reason: string;
  count: number;
  since: string;
  unsafe: boolean;
  /** Per type: Needs review `{ reasons, unsafeFlags }`, a mechanic suggestion, a ticket change group or a recurring problem group. */
  payload: unknown;
}

export interface ReviewList {
  total: number;
  page: number;
  types: { type: ReviewType; label: string }[];
  rows: ReviewRow[];
}

/** `type` left out is All (Recurring problems excluded). */
export async function getReview(type: ReviewType | undefined, page: number): Promise<ReviewList> {
  return (await api.get<ReviewList>('/vrms/knowledge/review', { params: { type, page } })).data;
}

export interface ReviewedResult {
  reviewBy: string;
  lastReviewedAt: string;
  updatedAt: string;
  cleared: { reasons: string[]; feedbackRows: number };
  stillWaiting: { unsafeFlags: number; suggestedChanges: number; ticketChanges: number };
}

export async function markReviewed(id: string, lastUpdatedAt: string): Promise<ReviewedResult> {
  const result = (await api.post<ReviewedResult>(`/vrms/knowledge/entries/${id}/reviewed`, { lastUpdatedAt })).data;
  refreshNavCounts();
  return result;
}

export interface TicketChangeGroup {
  entryId: string;
  kind: 'ADDED' | 'REWORDED';
  textKey: string;
  label: string;
  was: string | null;
  tickets: number;
  lastAt: string;
}

export async function decideTicketChange(body: {
  entryId: string;
  kind: 'ADDED' | 'REWORDED';
  textKey: string;
  decision: 'ADDED_TO_DRAFT' | 'IGNORED';
}): Promise<{ decision: string; draft: { baseVersion: number; highlightStep: number | null } | null; appendedFallback: boolean }> {
  const result = (await api.post('/vrms/knowledge/ticket-changes/decide', body)).data;
  refreshNavCounts();
  return result;
}

/** Rows under All, for the Suggestions tab badge (the sidebar reads `knowledgeReview`). */
export async function getReviewCount(): Promise<number> {
  return (await api.get<{ count: number }>('/vrms/knowledge/review/count')).data.count;
}

// ── History (spec 0044, AC-18) ────────────────────────────────────────────

export interface VersionRow {
  number: number;
  note: string | null;
  publishedByName: string | null;
  publishedByEmail: string;
  publishedAt: string;
}

export interface StatusChange {
  id: string;
  from: KnowledgeEntryStatus | null;
  to: KnowledgeEntryStatus | 'REVIEWED' | null;
  actorName: string | null;
  actorEmail: string | null;
  createdAt: string;
}

export interface EntryVersions {
  current: number | null;
  versions: (VersionRow & { current: boolean })[];
  statusChanges: StatusChange[];
  /** Open tickets whose issue still follows an older version. */
  olderTickets: { issueId: string; ticketId: string; repairNumber: string; status: RepairStatus; version: number }[];
}

export interface ListChange {
  type: 'same' | 'added' | 'removed' | 'reworded';
  from: string | null;
  to: string | null;
}

export interface VersionDetail extends VersionRow {
  content: EntryContent;
  /** Only when compared: `before` is this version, `after` the live guide. */
  diff?: { fields: { field: string; before: string | null; after: string | null }[]; steps: ListChange[]; parts: ListChange[] };
}

export async function getVersions(id: string): Promise<EntryVersions> {
  return (await api.get<EntryVersions>(`/vrms/knowledge/entries/${id}/versions`)).data;
}

export async function getVersion(id: string, number: number, compare: boolean): Promise<VersionDetail> {
  const params = compare ? { compare: 'current' } : undefined;
  return (await api.get<VersionDetail>(`/vrms/knowledge/entries/${id}/versions/${number}`, { params })).data;
}

/** Publishes a new version copying an old one. */
export async function restoreVersion(id: string, number: number, note: string) {
  const response = await api.post<{ id: string; version: number }>(`/vrms/knowledge/entries/${id}/restore`, { number, note });
  refreshNavCounts();
  return response.data;
}

/** Trucks that are not retired, by plate (editors; at most 20). */
export async function searchTrucks(q: string): Promise<{ vehicleId: string; plate: string; model: string }[]> {
  return (await api.get<{ vehicleId: string; plate: string; model: string }[]>('/vrms/knowledge/trucks', { params: { q: q || undefined } })).data;
}

// ── The guide panel on a ticket (spec 0044, AC-36 to AC-38) ───────────────

/** Word matches for one issue's text, best first; the ticket's truck orders them. */
export async function searchForIssue(issueId: string, limit: number): Promise<KnowledgeSearchResult> {
  return (await api.get<KnowledgeSearchResult>('/vrms/knowledge/search', { params: { issueId, limit } })).data;
}

export interface Offer {
  entryId: string;
  rank: number;
  source: 'WORD_SEARCH' | 'AI';
  surface: 'TICKET_PANEL' | 'AI_SUGGESTION';
}

/** Records what was shown. It never gets in the way of the ticket, so a failure stays quiet. */
export async function recordOffers(issueId: string, offers: Offer[]) {
  await api.post('/vrms/knowledge/offers', { issueId, offers }, { quiet: true });
}
