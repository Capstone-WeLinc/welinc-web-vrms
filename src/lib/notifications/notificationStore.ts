import { useEffect, useSyncExternalStore } from 'react';
import type { EventSourceMessage } from 'eventsource-parser';
import { getInboxCount, notificationStreamUrl, type NotificationItem } from '../api/notificationsApi';
import { refresh } from '../session/session';
import { useAuthStore } from '../../store/authStore';
import { readStream } from './streamReader';

// Spec 0031, AC-5, AC-11 and AC-13: the bell's count and its live stream, one per signed in
// person. The stream ends every 150 to 180 s or at token expiry; the browser reconnects at once
// with its current token and refetches the count, so nothing created in the gap is missed.
// One stream per browser, the fallback poll and toasts come in later slices (AC-12, AC-14, AC-15).

export type BadgeCounts = { unread: number; unreadGroups: number };

/** What the panel hears: a new item, a read change, or "refetch everything" after a gap. */
export type NotificationEvent =
  | { type: 'notification'; item: NotificationItem }
  | { type: 'read'; ids?: string[]; ticketId?: string; all?: boolean }
  | { type: 'unread'; id: string }
  | { type: 'resync' }
  | { type: 'permissions' };

/** Waits after a failed stream, by failures in a row (AC-14 replaces this with the poll). */
export const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
/** A 429 `STREAM_LIMIT` waits this long, and doesn't count as a failure (AC-14). */
export const LIMIT_WAIT_MS = 10_000;
/** Refresh the token first when it has less than this left, so the stream isn't cut at once. */
const TOKEN_MARGIN_MS = 10_000;

const NONE: BadgeCounts = { unread: 0, unreadGroups: 0 };

let counts: BadgeCounts = NONE;
let owner: string | null = null;
let generation = 0;
let abort: AbortController | null = null;
const listeners = new Set<() => void>();
const eventListeners = new Set<(event: NotificationEvent) => void>();

function emit() {
  for (const listener of listeners) listener();
}

function emitEvent(event: NotificationEvent) {
  for (const listener of eventListeners) listener(event);
}

/** Sets the badge from any answer that carries counts (the stream, a read change, a fetch). */
export function setBadgeCounts(next: BadgeCounts): void {
  if (next.unread === counts.unread && next.unreadGroups === counts.unreadGroups) return;
  counts = { unread: next.unread, unreadGroups: next.unreadGroups };
  emit();
}

/** Reads the count now; a failure keeps the last number. */
export function refreshBadge(): void {
  const asked = owner;
  if (asked === null) return;
  getInboxCount()
    .then((next) => {
      if (asked === owner) setBadgeCounts(next);
    })
    .catch(() => {
      // Keep the last number; the next reconnect reads it again
    });
}

/** The panel subscribes while it is open. */
export function onNotificationEvent(listener: (event: NotificationEvent) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

function handle(message: EventSourceMessage) {
  if (message.event === 'ping') return;
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(message.data) as Record<string, unknown>;
  } catch {
    return;
  }
  const next = data.counts as BadgeCounts | undefined;
  if (next) setBadgeCounts(next);
  switch (message.event) {
    case 'notification':
      emitEvent({ type: 'notification', item: data.item as NotificationItem });
      return;
    case 'read':
      emitEvent(
        data.resync
          ? { type: 'resync' }
          : {
              type: 'read',
              ids: data.ids as string[] | undefined,
              ticketId: data.ticketId as string | undefined,
              all: data.all === true,
            },
      );
      return;
    case 'unread':
      emitEvent({ type: 'unread', id: String(data.id) });
      return;
    case 'permissions':
      emitEvent({ type: 'permissions' });
  }
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

async function currentToken(): Promise<string | null> {
  const { token, expiresAt } = useAuthStore.getState();
  if (token && (!expiresAt || expiresAt - Date.now() > TOKEN_MARGIN_MS)) return token;
  const outcome = await refresh(token ?? undefined);
  return outcome === 'ok' ? useAuthStore.getState().token : null;
}

/** Keeps one stream open for as long as this generation lasts. */
async function run(mine: number) {
  let failures = 0;
  let opened = false;
  while (mine === generation) {
    const token = await currentToken();
    if (mine !== generation) return;
    if (!token) {
      await wait(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]);
      continue;
    }
    const controller = new AbortController();
    abort = controller;
    const end = await readStream(notificationStreamUrl(), token, handle, controller.signal, () => {
      failures = 0;
      // AC-13: anything created while the stream was down shows now (as a refetch, no toast)
      refreshBadge();
      if (opened) emitEvent({ type: 'resync' });
      opened = true;
    });
    if (mine !== generation || end.kind === 'aborted') return;
    if (end.kind === 'ended') continue; // the planned end: reconnect at once
    if (end.kind === 'status' && end.status === 401) {
      await refresh(token);
      continue;
    }
    if (end.kind === 'status' && end.status === 429) {
      await wait(LIMIT_WAIT_MS);
      continue;
    }
    await wait(RETRY_MS[Math.min(failures++, RETRY_MS.length - 1)]);
  }
}

function stop() {
  generation += 1;
  abort?.abort();
  abort = null;
}

/** Points the store at the signed in person; a change drops the last person's count and stream. */
function own(userId: string | null) {
  if (owner === userId) return;
  stop();
  owner = userId;
  setBadgeCounts(NONE);
  if (userId === null || typeof window === 'undefined') return;
  refreshBadge();
  void run(generation);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The bell's counts for this person, kept live by the stream (AC-5, AC-11). */
export function useBadgeCounts(userId: string | null): BadgeCounts {
  useEffect(() => {
    own(userId);
    return () => own(null);
  }, [userId]);
  return useSyncExternalStore(
    subscribe,
    () => counts,
    () => counts,
  );
}

export function setBadgeCountsForTest(next: BadgeCounts | null): void {
  counts = next ?? NONE;
  emit();
}
