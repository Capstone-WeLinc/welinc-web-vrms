import type { BackgroundCall } from './background';
import api from './axios';
import type { AuditEvent } from '../../types';

// Spec 0036: a ticket's timeline for anyone who can open the ticket, and one truck's history.

export type TimelineCategory = 'STATUS' | 'ASSIGNMENT' | 'EDITS' | 'COSTS' | 'FILES' | 'CHECKLIST' | 'KNOWLEDGE';

/** AC-3: the file an attachment event names, as it stands now. */
export interface TimelineFile {
  id: string;
  kind: string;
  fileName: string;
  /** Deleted since the event. */
  removed: boolean;
}

export type TimelineEvent = AuditEvent & { file?: TimelineFile };

export interface TimelinePage {
  data: TimelineEvent[];
  nextCursor: string | null;
  /** Spec 0037's seen time; null on a first visit. */
  lastSeenAt: string | null;
  isRepeatRepair: boolean;
}

export interface TimelineParams {
  categories?: TimelineCategory[];
  cursor?: string;
  limit?: number;
}

/** AC-4: the categories this person may filter by, cost events left out without ticket.costs.view. */
export async function getTimelineCatalog(): Promise<{ category: TimelineCategory; types: string[] }[]> {
  const response = await api.get<{ category: TimelineCategory; types: string[] }[]>('/vrms/repairs/timeline/catalog', { quiet: true });
  return response.data;
}

export async function getTicketTimeline(ticketId: string, params: TimelineParams = {}, options: BackgroundCall = {}): Promise<TimelinePage> {
  const { categories, ...rest } = params;
  const response = await api.get<TimelinePage>(`/vrms/repairs/${ticketId}/timeline`, {
    params: { ...rest, ...(categories && { categories: categories.join(',') }) },
    quiet: true,
    background: options.background,
  });
  return response.data;
}

export interface HistoryTicket {
  id: string;
  repairNumber: string;
  status: string;
  createdAt: string;
  closedAt: string | null;
  garageName: string;
  isRepeatRepair: boolean;
  issues: { description: string; categoryName: string | null; resolutionNote: string | null }[];
  /** AC-9: full readers only. */
  mechanicNames?: string[];
  /** AC-9: ticket.costs.view only. */
  totalCost?: number | null;
  /** AC-11: the caller may open this ticket. */
  canOpen: boolean;
}

export interface HistoryChange {
  id: string;
  field: string;
  before: string | null;
  after: string | null;
  note: string | null;
  actorName: string | null;
  createdAt: string;
  ticket: { id: string; repairNumber: string } | null;
}

export type HistoryItem =
  | { kind: 'ticket'; at: string; ticket: HistoryTicket }
  | { kind: 'change'; at: string; change: HistoryChange };

export type HistoryView = 'repairs' | 'all';

export async function getVehicleHistory(
  vehicleId: string,
  params: { view?: HistoryView; cursor?: string; limit?: number } = {},
  options: BackgroundCall = {},
): Promise<{ data: HistoryItem[]; nextCursor: string | null }> {
  const response = await api.get<{ data: HistoryItem[]; nextCursor: string | null }>(`/vrms/vehicles/${vehicleId}/history`, {
    params,
    quiet: true,
    background: options.background,
  });
  return response.data;
}
