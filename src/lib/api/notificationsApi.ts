import api from './axios';

// Spec 0031, API surface: the person's own bell. Every call is quiet: the bell shows its own
// error state, so a failed read never raises a toast.

export type NotificationTargetType = 'REPAIR_TICKET' | 'REFERRAL' | 'REPORT' | 'REPORT_SUBSCRIPTIONS' | 'KNOWLEDGE_ENTRY';

/** AC-27: VMMS's inbox item plus the additive VRMS fields. */
export interface NotificationItem {
  id: string;
  source: 'vrms';
  type: string;
  category: 'REPAIR' | 'VERIFICATION' | 'DEADLINE' | 'INTEGRATION' | 'REPORTS';
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
  actorName: string | null;
  repairTicketId: string | null;
  actionTarget: { type: NotificationTargetType | string; id: string } | null;
  data: Record<string, unknown>;
}

export interface InboxCounts {
  total: number;
  unread: number;
  unreadGroups: number;
}

export interface NotificationGroup {
  key: string;
  ticket: { id: string; repairNumber: string; plate: string } | null;
  latest: NotificationItem;
  items: NotificationItem[];
  itemCount: number;
  unreadCount: number;
}

export type InboxFilter = 'unread' | 'all';

export interface GroupedInbox {
  groups: NotificationGroup[];
  nextCursor: string | null;
  counts: InboxCounts;
}

export interface FlatInbox {
  items: NotificationItem[];
  nextCursor: string | null;
  counts: Omit<InboxCounts, 'unreadGroups'>;
}

const BASE = '/vrms/notifications';

export async function getGroupedInbox(filter: InboxFilter, cursor?: string | null): Promise<GroupedInbox> {
  const response = await api.get<GroupedInbox>(`${BASE}/inbox`, {
    params: { view: 'grouped', filter, ...(cursor ? { cursor } : {}) },
    quiet: true,
  });
  return response.data;
}

/** One group's items past the first five (Show more inside a group, AC-7). */
export async function getGroupItems(
  ticketId: string,
  filter: InboxFilter,
  cursor?: string | null,
): Promise<FlatInbox> {
  const response = await api.get<FlatInbox>(`${BASE}/inbox`, {
    params: { view: 'flat', filter, ticketId, limit: 20, ...(cursor ? { cursor } : {}) },
    quiet: true,
  });
  return response.data;
}

export async function getInboxCount(): Promise<Pick<InboxCounts, 'unread' | 'unreadGroups'>> {
  const response = await api.get<Pick<InboxCounts, 'unread' | 'unreadGroups'>>(`${BASE}/inbox/count`, {
    quiet: true,
  });
  return response.data;
}

type CountsReply = { counts: InboxCounts };

export async function markNotificationRead(id: string): Promise<InboxCounts> {
  return (await api.patch<CountsReply>(`${BASE}/inbox/${id}/read`, undefined, { quiet: true })).data.counts;
}

export async function markNotificationUnread(id: string): Promise<InboxCounts> {
  return (await api.patch<CountsReply>(`${BASE}/inbox/${id}/unread`, undefined, { quiet: true })).data.counts;
}

export async function markTicketNotificationsRead(ticketId: string): Promise<InboxCounts> {
  return (await api.patch<CountsReply>(`${BASE}/inbox/tickets/${ticketId}/read`, undefined, { quiet: true })).data
    .counts;
}

export async function markAllNotificationsRead(): Promise<InboxCounts> {
  return (await api.patch<CountsReply>(`${BASE}/inbox/read-all`, undefined, { quiet: true })).data.counts;
}

/** The stream's address; read with `fetch` because a plain EventSource can't send the token. */
export function notificationStreamUrl(): string {
  return `${import.meta.env.VITE_API_BASE_URL}${BASE}/stream`;
}

/** Spec 0031, AC-18: one type's switches in the bell's settings view. */
export interface NotificationPreference {
  type: string;
  label: string;
  group: 'Your work' | 'Requests' | 'Verification' | 'Deadlines' | 'Other systems' | 'Reports';
  bell: boolean;
  /** `all`: always on. `assigned`: overdue, off only for alerts you get as a verifier. */
  bellLocked: 'all' | 'assigned' | 'none';
  email: boolean;
  emailDefault: boolean;
  /** VRMS spec 0035, AC-17: the phone push switch and its Settings default. Never locked. */
  push: { value: boolean; default: boolean };
  customized: boolean;
}

export interface NotificationPreferences {
  /** False when the server has no notification sender (AC-26). */
  emailAvailable: boolean;
  /** Spec 0035, AC-23: false when the server sends no phone push. */
  pushAvailable: boolean;
  /** Spec 0035, AC-23a: the person has a phone that takes pushes, so the Push column shows. */
  hasPushDevice: boolean;
  types: NotificationPreference[];
}

/** A left out field stays, null clears the choice, a boolean stores it (AC-19). */
export interface PreferenceChange {
  type: string;
  bell?: boolean | null;
  email?: boolean | null;
  push?: boolean | null;
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return (await api.get<NotificationPreferences>(`${BASE}/preferences`, { quiet: true })).data;
}

export async function updateNotificationPreferences(changes: PreferenceChange[]): Promise<NotificationPreferences> {
  return (await api.put<NotificationPreferences>(`${BASE}/preferences`, changes, { quiet: true })).data;
}
