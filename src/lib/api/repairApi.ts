import api from './axios';
import { refreshNavCounts } from '../navCounts';
import type {
  AccountType,
  ClockSwitched,
  CreateRepairPayload,
  IssueResolution,
  PriorityLevel,
  RepairHistoryRow,
  RepairHistorySummary,
  RepairIssueStep,
  RepairStatus,
  RepairTicket,
  TicketTimeEntry,
} from '../../types';
import type { FixOffer } from './aiApi';
import type { RepairStage } from '../../features/repair/lib/repairListFilters';
import type { RepairView } from '../../features/repair/lib/repairViews';

export interface RepairListParams {
  search?: string;
  /** Without it the server returns open tickets only. */
  status?: RepairStatus;
  garageId?: string;
  /** Admins only; the server ignores it for mechanics. */
  mechanicId?: string;
  /** Open tickets past their due date, by the server's clock. */
  overdue?: boolean;
  /** Spec 0047: one part of a dashboard bar. */
  stage?: RepairStage;
  /** Spec 0029, AC-35: open tickets whose truck VMMS removed. */
  truckRemoved?: boolean;
  /** Spec 0027, AC-4: a sidebar preset; the server applies the same rule its count uses. */
  view?: RepairView;
  /** Spec 0037, AC-15: adds `changedSinceSeen` to each row; only the repair list page asks. */
  withChanged?: boolean;
  /** Ticket table proposal, item 3: the order; without it the server's own. */
  sort?: 'opened' | 'due' | 'priority';
  /** With `sort`: opened asc is oldest first, due asc puts undated last, priority desc is highest first. */
  dir?: 'asc' | 'desc';
  /** Neither page nor limit returns every matching row. */
  page?: number;
  limit?: number;
}

/** Spec 0037, AC-14: this person has seen the ticket up to `upTo` (the newest timeline entry loaded). */
export async function markTicketSeen(id: string, upTo: string): Promise<void> {
  await api.put(`/vrms/repairs/${encodeURIComponent(id)}/seen`, { upTo }, { quiet: true });
}

export async function getRepairs(
  params: RepairListParams = {},
  options: { quiet?: boolean; background?: boolean } = {},
): Promise<{ data: RepairTicket[], total: number }> {
  const response = await api.get<{ data: RepairTicket[], total: number } | RepairTicket[]>('/vrms/repairs', {
    params: { ...params, search: params.search || undefined, overdue: params.overdue || undefined, truckRemoved: params.truckRemoved || undefined, withChanged: params.withChanged || undefined },
    quiet: options.quiet,
    background: options.background,
  });
  if (Array.isArray(response.data)) {
    return { data: response.data, total: response.data.length };
  }
  return response.data;
}

export interface RepairHistoryParams {
  search?: string;
  status?: 'CLOSED' | 'CANCELLED';
  garageId?: string;
  /** Feature 23: only tickets this user verified. */
  verifiedBy?: string;
  /** Only tickets the caller worked on as a mechanic: the mechanic's Finished sub page (ticket list QA, Dec 2026). */
  mechanic?: 'me';
  /** ISO instant, inclusive, on the close date. */
  from?: string;
  /** ISO instant, exclusive. */
  to?: string;
  page?: number;
  limit?: number;
}

export interface RepairHistoryResponse {
  data: RepairHistoryRow[];
  total: number;
  summary: RepairHistorySummary;
  /** Everyone who verified a closed ticket the caller can read, sorted by name. Ignores the other filters. */
  verifiers: VerifierOption[];
}

export interface VerifierOption {
  id: string;
  name: string;
}

export async function getRepairHistory(
  params: RepairHistoryParams = {},
  options: { quiet?: boolean } = {},
): Promise<RepairHistoryResponse> {
  const response = await api.get<RepairHistoryResponse>('/vrms/repairs/history', {
    params: { ...params, search: params.search || undefined },
    quiet: options.quiet,
  });
  return response.data;
}

/** `quiet` skips the global error toasts, for the background refetch that handles its own (spec 0019, AC-23). */
export async function getRepair(repairId: string, options: { quiet?: boolean; background?: boolean } = {}): Promise<RepairTicket> {
  const response = await api.get<RepairTicket>(`/vrms/repairs/${repairId}`, { quiet: options.quiet, background: options.background });
  return response.data;
}

export async function updateRepairStatus(
  repairId: string,
  status: RepairStatus,
  extras: {
    cancellationReason?: string;
    remarks?: string;
    /** Required: the server refuses a move without it (spec 0014, AC-12). */
    lastUpdatedAt: string;
    /** Spec 0007, AC-31: required on In progress to For verification. */
    resolutions?: IssueResolution[];
    /** Spec 0029 (child 0005), AC-31: the reading at the close, at least the opening one. */
    closingOdometer?: number;
    /** AC-28: beyond repair asks VMMS to retire the truck, with the reason. */
    closeOutcome?: 'REPAIRED' | 'BEYOND_REPAIR';
    beyondRepairReason?: string;
    /** Optional with beyond repair, pesos, sent to VMMS. */
    estimatedRepairCost?: number;
    /** Spec 0039: sent only when the ticket already carries `timeLog`. */
    clockSource?: 'WEB';
  },
): Promise<RepairTicket & { clockSwitched?: ClockSwitched | null }> {
  const response = await api.patch<RepairTicket & { clockSwitched?: ClockSwitched | null }>(`/vrms/repairs/${repairId}/status`, {
    status,
    ...extras,
  });
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

export interface StartTimeResponse {
  entry: TicketTimeEntry;
  alreadyRunning: boolean;
  switched: ClockSwitched | null;
  adjusted: boolean;
  trimmed: boolean;
}

export interface PauseTimeResponse {
  entry: TicketTimeEntry | null;
  deleted: boolean;
  adjusted: boolean;
  trimmed: boolean;
}

/** Spec 0039: start the viewer's clock from the web; sends no `at`. */
export async function startTicketTime(repairId: string, entryId: string): Promise<StartTimeResponse> {
  const response = await api.post<StartTimeResponse>(`/vrms/repairs/${encodeURIComponent(repairId)}/time/start`, {
    entryId,
    source: 'WEB',
  });
  return response.data;
}

/** Spec 0039: pause the viewer's running clock entry from the web. */
export async function pauseTicketTime(repairId: string, entryId: string): Promise<PauseTimeResponse> {
  const response = await api.post<PauseTimeResponse>(`/vrms/repairs/${encodeURIComponent(repairId)}/time/pause`, {
    entryId,
    source: 'WEB',
  });
  return response.data;
}

export interface TimeEntryResponse {
  entry: TicketTimeEntry;
}

export interface AddTimeEntryPayload {
  mechanicId: string;
  startedAt: string;
  endedAt: string;
  reason: string;
}

export interface EditTimeEntryPayload {
  startedAt?: string;
  endedAt?: string;
  reason: string;
}

/**
 * Spec 0039, AC-27: chief time corrections. `quiet: true` keeps a 403 `OWN_ENTRY` from raising
 * the global denied toast while the dialog shows the server's own message.
 */
export async function addTicketTimeEntry(repairId: string, payload: AddTimeEntryPayload): Promise<TimeEntryResponse> {
  const response = await api.post<TimeEntryResponse>(
    `/vrms/repairs/${encodeURIComponent(repairId)}/time/entries`,
    payload,
    { quiet: true },
  );
  return response.data;
}

export async function editTicketTimeEntry(
  repairId: string,
  entryId: string,
  payload: EditTimeEntryPayload,
): Promise<TimeEntryResponse> {
  const response = await api.patch<TimeEntryResponse>(
    `/vrms/repairs/${encodeURIComponent(repairId)}/time/entries/${encodeURIComponent(entryId)}`,
    payload,
    { quiet: true },
  );
  return response.data;
}

export async function stopTicketTimeEntry(repairId: string, entryId: string, reason: string): Promise<TimeEntryResponse> {
  const response = await api.post<TimeEntryResponse>(
    `/vrms/repairs/${encodeURIComponent(repairId)}/time/entries/${encodeURIComponent(entryId)}/stop`,
    { reason },
    { quiet: true },
  );
  return response.data;
}

export async function removeTicketTimeEntry(repairId: string, entryId: string, reason: string): Promise<TimeEntryResponse> {
  const response = await api.post<TimeEntryResponse>(
    `/vrms/repairs/${encodeURIComponent(repairId)}/time/entries/${encodeURIComponent(entryId)}/remove`,
    { reason },
    { quiet: true },
  );
  return response.data;
}

/** Link, relink (an entry id) or remove (null) one issue's known fix (spec 0007, AC-29). */
export async function linkIssueKnowledge(
  repairId: string,
  issueId: string,
  knowledgeEntryId: string | null,
  lastUpdatedAt: string,
  /** Update checklist: the same guide at its latest version (spec 0044, AC-35). */
  refresh?: boolean,
  /** Set when the guide came from the AI's match (spec 0042, AC-11). */
  suggestionId?: string,
): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`/vrms/repairs/${repairId}/issues/${issueId}/knowledge`, {
    knowledgeEntryId,
    lastUpdatedAt,
    ...(refresh ? { refresh } : {}),
    ...(suggestionId ? { suggestionId } : {}),
  });
  return response.data;
}

/** Tick or untick one known fix step; the ticket's updatedAt stays (spec 0007, AC-28). */
/** Spec 0023, AC-6: an issue's full checklist in order; an id for a kept step, none for a new one. */
export async function saveIssueChecklist(
  repairId: string,
  issueId: string,
  payload: { checklistVersion: number; steps: { id?: string; text: string }[] },
): Promise<RepairTicket> {
  const response = await api.put<RepairTicket>(`/vrms/repairs/${repairId}/issues/${issueId}/steps`, payload);
  return response.data;
}

export async function checkIssueStep(repairId: string, issueId: string, stepId: string, checked: boolean): Promise<RepairIssueStep> {
  const response = await api.patch<RepairIssueStep>(`/vrms/repairs/${repairId}/issues/${issueId}/steps/${stepId}`, { checked });
  return response.data;
}

/** Spec 0029, AC-5: `fleetStale` when VMMS couldn't be reached and the truck came from VRMS's copy. */
export async function createRepair(payload: CreateRepairPayload): Promise<RepairTicket & { fleetStale?: boolean }> {
  const response = await api.post<RepairTicket & { fleetStale?: boolean }>('/vrms/repairs', payload);
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

export interface UpdateCostsPayload {
  isLumpSum: boolean;
  partsCost?: number;
  laborCost?: number;
  /** Sent only with `can.editShopCost` (spec 0038, 0003 AC-39); left out, the server keeps it. */
  outsourcedCost?: number;
  parts?: { description: string; unitCost: number; quantity: number; knowledgeEntryPartId?: string; partId?: string }[];
  lastUpdatedAt: string;
}

export async function updateRepairCosts(
  repairId: string,
  payload: UpdateCostsPayload,
): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`/vrms/repairs/${repairId}/costs`, payload);
  return response.data;
}

export async function unlockRepairTicket(
  repairId: string,
  unlockReason: string,
  lastUpdatedAt: string,
): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`/vrms/repairs/${repairId}/unlock`, {
    unlockReason,
    lastUpdatedAt,
  });
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

/** Relocks an unlocked finished ticket by sending PATCH status with its current status (spec 0021, AC-3). */
export function lockRepairTicket(
  ticket: Pick<RepairTicket, 'id' | 'status' | 'updatedAt'>,
): Promise<RepairTicket> {
  return updateRepairStatus(ticket.id, ticket.status, { lastUpdatedAt: ticket.updatedAt });
}

/** Spec 0019: what every edit sends. `reason` is required on an unlocked Closed or Cancelled ticket (AC-3). */
export interface TicketEditBase {
  lastUpdatedAt: string;
  reason?: string;
}

/** PATCH /details: only the fields that changed (spec 0019, AC-4 to AC-8). */
export interface EditDetailsPayload extends TicketEditBase {
  /** At most one of an existing driver and a new one by LTO license (AC-4). */
  driverId?: string;
  newDriver?: { name: string; licenseNumber: string };
  odometerReading?: number;
  /** The reading is right even though it jumps far above the last one (AC-5). */
  confirmOdometerJump?: boolean;
  priority?: PriorityLevel;
  /** Corporate needs corporationId; Online clears the corporation (AC-7). */
  accountType?: AccountType;
  corporationId?: string;
}

export async function editTicketDetails(repairId: string, payload: EditDetailsPayload): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`/vrms/repairs/${repairId}/details`, payload);
  return response.data;
}

/**
 * Sets the full mechanic list on any open ticket (ticket.assign, spec 0019, AC-9). The first
 * mechanic on an Open ticket makes it Assigned; removing the last from an Assigned one makes it
 * Open again (AC-10). Also behind the Assign action of an Open ticket (spec 0016, AC-17).
 */
export async function setMechanics(repairId: string, mechanicIds: string[], base: TicketEditBase): Promise<RepairTicket> {
  const response = await api.put<RepairTicket>(`/vrms/repairs/${repairId}/assignments`, {
    ...base,
    mechanics: mechanicIds.map((id) => ({ id })),
  });
  refreshNavCounts(); // spec 0027, AC-7: the sidebar counts follow your own moves
  return response.data;
}

/** POST /issues: create's issue fields and rules (spec 0019, AC-14). */
export interface AddIssuePayload extends TicketEditBase {
  categoryId: string;
  rootCause: string;
  /** Left out when blank and a known fix is picked: the server uses its name. */
  description?: string;
  knowledgeEntryId?: string;
  offers?: FixOffer[];
}

export async function addTicketIssue(repairId: string, payload: AddIssuePayload): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`/vrms/repairs/${repairId}/issues`, payload);
  return response.data;
}


/** PATCH /issues/:issueId: the system and the text after "[System] " (spec 0019, AC-15). */
export async function editTicketIssue(
  repairId: string,
  issueId: string,
  payload: TicketEditBase & { categoryId: string; text: string; offers?: FixOffer[] },
): Promise<RepairTicket> {
  const response = await api.patch<RepairTicket>(`/vrms/repairs/${repairId}/issues/${issueId}`, payload);
  return response.data;
}

/** A POST, since proxies may drop a DELETE body; the last issue answers 400 LAST_ISSUE (spec 0019, AC-16, AC-17). */
export async function removeTicketIssue(repairId: string, issueId: string, base: TicketEditBase): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`/vrms/repairs/${repairId}/issues/${issueId}/remove`, base);
  return response.data;
}

/** Spec 0030, AC-9: the date a reset would set now, and where each issue's hours came from. */
export interface DueDatePreview {
  dueAt: string;
  source: 'PRIORITY' | 'ISSUE_TYPE';
  priorityHours: number;
  issueHours: number;
  /** The worked out date had passed, so it is now plus the priority hours (AC-6). */
  escalated: boolean;
  issues: { id: string; description: string; hours: number; from: 'KNOWLEDGE' | 'ESTIMATE' | 'CATEGORY' | 'NONE' }[];
}

/** PUT /due-date: a hand date with a reason (ticket.due_date.edit, spec 0030, AC-8). */
export async function changeDueDate(repairId: string, payload: { dueAt: string; reason: string; lastUpdatedAt: string }): Promise<RepairTicket> {
  const response = await api.put<RepairTicket>(`/vrms/repairs/${repairId}/due-date`, payload);
  return response.data;
}

export async function getAutomaticDueDate(repairId: string): Promise<DueDatePreview> {
  const response = await api.get<DueDatePreview>(`/vrms/repairs/${repairId}/due-date/automatic`);
  return response.data;
}

/** POST /due-date/automatic: back to the automatic date, worked out again on save (spec 0030, AC-9). */
export async function resetDueDate(repairId: string, payload: { reason: string; lastUpdatedAt: string }): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`/vrms/repairs/${repairId}/due-date/automatic`, payload);
  return response.data;
}

/**
 * POST /status-override: an Admin puts the ticket into another status with a reason, outside the
 * normal steps (ticket.status.override, spec 0033). `expectedStatus` is the status the dialog
 * opened on; a different one answers 409 STATUS_CHANGED.
 */
export async function overrideRepairStatus(
  repairId: string,
  payload: { status: RepairStatus; reason: string; expectedStatus: RepairStatus },
): Promise<RepairTicket> {
  const response = await api.post<RepairTicket>(`/vrms/repairs/${repairId}/status-override`, payload);
  refreshNavCounts(); // the sidebar counts follow the move, as for a normal one
  return response.data;
}

export type FixNoteChoice = 'USE' | 'EDIT' | 'ORIGINAL';

/** The verifier's pick for one issue's note (spec 0042, AC-22). `text` goes with EDIT only. */
export async function chooseFixNote(repairId: string, issueId: string, choice: FixNoteChoice, text?: string) {
  await api.put(`/vrms/repairs/${repairId}/issues/${issueId}/fix-note`, { choice, text });
}

export interface MoveGaragePayload {
  garageId: string;
  reason: string;
  keepMechanics: boolean;
  lastUpdatedAt: string;
}

export interface MoveGarageResponse {
  id: string;
  repairNumber: string;
  garage: { id: string; name: string };
  canOpen: boolean;
}

/** Spec 0046, AC-17 and AC-18: move an open ticket to another active garage with a reason. */
export async function moveTicketGarage(repairId: string, payload: MoveGaragePayload): Promise<MoveGarageResponse> {
  const response = await api.post<MoveGarageResponse>(`/vrms/repairs/${encodeURIComponent(repairId)}/move-garage`, payload);
  refreshNavCounts();
  return response.data;
}
