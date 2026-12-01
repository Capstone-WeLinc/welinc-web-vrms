import { useEffect, useSyncExternalStore } from 'react';
import type { EventSourceMessage } from 'eventsource-parser';
import { getInboxCount, notificationStreamUrl, type NotificationItem } from '../api/notificationsApi';
import { refresh } from '../session/session';
import { useAuthStore } from '../../store/authStore';
import { showDesktop } from './desktopPopups';
import { readStream } from './streamReader';
import { joinTabs, type Relay, type RelayMessage } from './tabRelay';

// Spec 0031, the bell's live side, one per signed in person:
// - AC-12: one stream per browser. The tab holding the Web Lock opens it and relays every event
//   and count to the other tabs (`tabRelay.ts`); when it closes, a waiting tab takes over.
// - AC-9: read and unread changes come back on the stream, so every tab hears them; counts from a
//   tab's own read call are relayed too, so they also reach other tabs while the stream is down.
// - AC-13: the stream ends every 150 to 180 s or at token expiry; the browser reconnects at once
//   with its current token and refetches, so nothing created in the gap is missed (no toast).
// - AC-14: 3 failures in a row switch to fetching the counts every 30 s while a tab is visible,
//   and the stream is tried again every 60 s. A planned end and a 429 aren't failures.

export type BadgeCounts = { unread: number; unreadGroups: number };

/** What the bell, the panel and the permissions hear. */
export type NotificationEvent =
  | { type: 'notification'; item: NotificationItem }
  | { type: 'read'; ids?: string[]; ticketId?: string; all?: boolean }
  | { type: 'unread'; id: string }
  | { type: 'resync' }
  /** AC-16: refetch permissions; `roles` means they changed in the token, so refresh it first. */
  | { type: 'permissions'; roles?: boolean }
  /** Spec 0037, AC-4: tickets changed (ids only) or too many to list. */
  | { type: 'ticket'; ids?: string[]; all?: boolean }
  /** Spec 0037, AC-4: a queue (referrals, expedite, deliveries) changed. */
  | { type: 'queue'; q: string };

/** Waits after a failed stream, by failures in a row, before the fallback poll starts. */
export const RETRY_MS = [1_000, 2_000];
/** AC-14: this many failures in a row start the fallback poll. */
export const FAILURES_BEFORE_POLL = 3;
/** AC-14: the fallback poll of the counts, while a VRMS tab is visible. */
export const POLL_MS = 30_000;
/** AC-14: how often the stream is tried again while the fallback poll runs. */
export const STREAM_RETRY_MS = 60_000;
/** A 429 `STREAM_LIMIT` waits this long, and doesn't count as a failure (AC-14). */
export const LIMIT_WAIT_MS = 10_000;
/** Refresh the token first when it has less than this left, so the stream isn't cut at once. */
const TOKEN_MARGIN_MS = 10_000;

const NONE: BadgeCounts = { unread: 0, unreadGroups: 0 };

let counts: BadgeCounts = NONE;
let owner: string | null = null;
let generation = 0;
let relay: Relay | null = null;
let live = false;
let opener: ((item: NotificationItem) => void) | null = null;
const listeners = new Set<() => void>();
const eventListeners = new Set<(event: NotificationEvent) => void>();
const liveListeners = new Set<(live: boolean) => void>();

function emit() {
  for (const listener of listeners) listener();
}

function emitEvent(event: NotificationEvent) {
  for (const listener of eventListeners) listener(event);
}

function setCounts(next: BadgeCounts): boolean {
  if (next.unread === counts.unread && next.unreadGroups === counts.unreadGroups) return false;
  counts = { unread: next.unread, unreadGroups: next.unreadGroups };
  emit();
  return true;
}

/** Sets the badge from any answer that carries counts, and tells this person's other tabs. */
export function setBadgeCounts(next: BadgeCounts): void {
  const changed = setCounts(next);
  if (changed && owner !== null) relay?.post({ t: 'counts', user: owner, counts });
}

/** Reads the count now; a failure keeps the last number. Resolves true when it changed. */
export function refreshBadge(): Promise<boolean> {
  const asked = owner;
  if (asked === null) return Promise.resolve(false);
  return getInboxCount()
    .then((next) => {
      if (asked !== owner) return false;
      const changed = setCounts(next);
      if (changed) relay?.post({ t: 'counts', user: asked, counts });
      return changed;
    })
    .catch(() => false);
}

/** The bell, the panel and the permissions subscribe. */
export function onNotificationEvent(listener: (event: NotificationEvent) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

/** True while the stream is open in some tab of this browser (false during the fallback poll). */
export function isStreamLive(): boolean {
  return live;
}

/** Hears the stream go up or down (the permissions poll runs only while it is down). */
export function onStreamLive(listener: (live: boolean) => void): () => void {
  liveListeners.add(listener);
  return () => {
    liveListeners.delete(listener);
  };
}

function setLive(next: boolean, share: boolean) {
  if (next !== live) {
    live = next;
    for (const listener of liveListeners) listener(live);
  }
  if (share && owner !== null) relay?.post({ t: 'live', user: owner, live });
}

/** AC-17: what clicking a desktop pop up does (the bell registers it: mark read, open the target). */
export function setNotificationOpener(next: ((item: NotificationItem) => void) | null): void {
  opener = next;
}

/** An event from the stream: this tab hears it, and so do the others. */
function share(event: NotificationEvent) {
  emitEvent(event);
  if (owner !== null) relay?.post({ t: 'event', user: owner, event });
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
    case 'notification': {
      const item = data.item as NotificationItem;
      share({ type: 'notification', item });
      // AC-17: a system pop up only when no VRMS tab of this browser is visible
      if (relay && !relay.anyVisible() && opener) showDesktop(item, opener);
      return;
    }
    case 'read':
      share(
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
      share({ type: 'unread', id: String(data.id) });
      return;
    case 'permissions':
      share({ type: 'permissions', roles: data.roles === true });
      return;
    case 'ticket':
      share(data.all === true ? { type: 'ticket', all: true } : { type: 'ticket', ids: data.ids as string[] });
      return;
    case 'queue':
      share({ type: 'queue', q: String(data.q) });
  }
}

/** A message another tab posted. */
function receive(message: RelayMessage) {
  switch (message.t) {
    case 'event':
      if (message.user === owner) emitEvent(message.event);
      return;
    case 'counts':
      if (message.user === owner) setCounts(message.counts);
      return;
    case 'live':
      if (message.user === owner) setLive(message.live, false);
      return;
    case 'visible':
      // A tab that just opened learns from the stream tab whether the stream is up
      if (relay?.leading && owner !== null) relay.post({ t: 'live', user: owner, live });
  }
}

function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const timer = window.setTimeout(done, ms);
    function done() {
      window.clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    }
    signal.addEventListener('abort', done);
  });
}

async function currentToken(): Promise<string | null> {
  const { token, expiresAt } = useAuthStore.getState();
  if (token && (!expiresAt || expiresAt - Date.now() > TOKEN_MARGIN_MS)) return token;
  const outcome = await refresh(token ?? undefined);
  return outcome === 'ok' ? useAuthStore.getState().token : null;
}

/** The stream tab's loop: keeps one stream open until `signal` aborts (sign out, a new person). */
async function run(mine: number, signal: AbortSignal) {
  let failures = 0;
  let opened = false;
  let poll: number | null = null;

  const pollOnce = () => {
    if (!relay?.anyVisible()) return;
    void refreshBadge().then((changed) => {
      // The count moved while the stream was down: open panels refetch (no toast)
      if (changed && mine === generation) share({ type: 'resync' });
    });
  };
  const startPoll = () => {
    if (poll !== null) return;
    pollOnce();
    poll = window.setInterval(pollOnce, POLL_MS);
  };
  const stopPoll = () => {
    if (poll !== null) window.clearInterval(poll);
    poll = null;
  };
  const current = () => mine === generation && !signal.aborted;
  /** One more failure in a row: wait, and from the third on, poll the counts meanwhile. */
  const failed = async () => {
    failures += 1;
    if (failures >= FAILURES_BEFORE_POLL) {
      setLive(false, true);
      startPoll();
      await pause(STREAM_RETRY_MS, signal);
    } else {
      await pause(RETRY_MS[failures - 1] ?? RETRY_MS[RETRY_MS.length - 1], signal);
    }
  };

  try {
    while (current()) {
      const token = await currentToken();
      if (!current()) return;
      if (!token) {
        await failed();
        continue;
      }
      const controller = new AbortController();
      const cut = () => controller.abort();
      signal.addEventListener('abort', cut);
      const end = await readStream(notificationStreamUrl(), token, handle, controller.signal, () => {
        failures = 0;
        stopPoll();
        setLive(true, true);
        // AC-13: anything created while the stream was down shows now (as a refetch, no toast)
        void refreshBadge();
        if (opened) share({ type: 'resync' });
        opened = true;
      });
      signal.removeEventListener('abort', cut);
      if (!current() || end.kind === 'aborted') return;
      if (end.kind === 'ended') continue; // the planned end: reconnect at once
      if (end.kind === 'status' && end.status === 401) {
        if ((await refresh(token)) !== 'ok') await failed();
        continue;
      }
      if (end.kind === 'status' && end.status === 429) {
        await pause(LIMIT_WAIT_MS, signal);
        continue;
      }
      await failed();
    }
  } finally {
    stopPoll();
  }
}

function stop() {
  generation += 1;
  relay?.close();
  relay = null;
}

/** Points the store at the signed in person; a change drops the last person's count and stream. */
function own(userId: string | null) {
  if (owner === userId) return;
  stop();
  owner = userId;
  setLive(false, false);
  setCounts(NONE);
  if (userId === null || typeof window === 'undefined') return;
  void refreshBadge();
  const mine = generation;
  relay = joinTabs({ lead: (signal) => run(mine, signal), receive });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The bell's counts for this person, kept live by the stream (AC-5, AC-11, AC-12). */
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
