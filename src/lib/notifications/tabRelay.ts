// Spec 0031, AC-12 ("One stream per browser"): the tab that wins the Web Lock `vrms-notifications`
// opens the stream and posts what it hears on a BroadcastChannel; the other tabs listen. Each tab
// reports its visibility, so the stream tab knows whether any VRMS tab is visible (AC-15, AC-17).
// When the stream tab closes, the browser hands the lock to a waiting tab at once.

import type { BadgeCounts, NotificationEvent } from './notificationStore';

export const LOCK_NAME = 'vrms-notifications';
export const CHANNEL_NAME = 'vrms-notifications';

/** What tabs say to each other. `user` keeps one person's messages away from another's tabs. */
export type RelayMessage =
  | { t: 'event'; user: string; event: NotificationEvent }
  | { t: 'counts'; user: string; counts: BadgeCounts }
  | { t: 'live'; user: string; live: boolean }
  | { t: 'visible'; tab: string; visible: boolean }
  | { t: 'gone'; tab: string }
  | { t: 'roll' };

type Channel = Pick<BroadcastChannel, 'postMessage' | 'close'> & {
  onmessage: ((event: MessageEvent) => void) | null;
};

/** The browser features one stream per browser needs; tests hand in fakes. */
export type RelayHost = {
  locks: Pick<LockManager, 'request'> | undefined;
  openChannel: (() => Channel) | undefined;
  isVisible: () => boolean;
  onVisibilityChange: (listener: () => void) => () => void;
  onPageHide: (listener: () => void) => () => void;
};

export function browserHost(): RelayHost {
  const hasWindow = typeof window !== 'undefined';
  return {
    locks: typeof navigator !== 'undefined' ? navigator.locks : undefined,
    openChannel:
      typeof BroadcastChannel === 'undefined' ? undefined : () => new BroadcastChannel(CHANNEL_NAME) as Channel,
    isVisible: () => typeof document === 'undefined' || document.visibilityState === 'visible',
    onVisibilityChange: (listener) => {
      if (!hasWindow) return () => undefined;
      document.addEventListener('visibilitychange', listener);
      return () => document.removeEventListener('visibilitychange', listener);
    },
    onPageHide: (listener) => {
      if (!hasWindow) return () => undefined;
      window.addEventListener('pagehide', listener);
      return () => window.removeEventListener('pagehide', listener);
    },
  };
}

export type RelayHandlers = {
  /** This tab won the lock: run the stream until `signal` aborts. */
  lead: (signal: AbortSignal) => Promise<void>;
  /** A message another tab posted (never this tab's own). */
  receive: (message: RelayMessage) => void;
};

export type Relay = {
  /** True while this tab holds the stream. */
  readonly leading: boolean;
  /** True when the browser can share one stream; false means every tab opens its own. */
  readonly shared: boolean;
  post: (message: RelayMessage) => void;
  /** Whether any VRMS tab of this browser is visible, this one included (AC-15, AC-17). */
  anyVisible: () => boolean;
  close: () => void;
};

let tabCounter = 0;

/**
 * Joins the browser's tabs: waits for the lock (or leads at once where Web Locks or
 * BroadcastChannel is missing, each tab with its own stream) and keeps the visibility map.
 */
export function joinTabs(handlers: RelayHandlers, host: RelayHost = browserHost()): Relay {
  const tab = `${Date.now().toString(36)}-${(++tabCounter).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const others = new Map<string, boolean>();
  const stop = new AbortController();
  const channel = host.locks && host.openChannel ? host.openChannel() : null;
  let leading = false;
  let closed = false;

  const post = (message: RelayMessage) => {
    if (!channel || closed) return;
    try {
      channel.postMessage(message);
    } catch {
      // A closed channel during unload: nothing to tell
    }
  };
  const sayVisible = () => post({ t: 'visible', tab, visible: host.isVisible() });

  if (channel) {
    channel.onmessage = (event: MessageEvent) => {
      const message = event.data as RelayMessage;
      if (!message || typeof message !== 'object') return;
      if (message.t === 'visible') others.set(message.tab, message.visible);
      else if (message.t === 'gone') others.delete(message.tab);
      else if (message.t === 'roll') sayVisible();
      handlers.receive(message);
    };
  }

  const offVisibility = host.onVisibilityChange(sayVisible);
  const offHide = host.onPageHide(() => post({ t: 'gone', tab }));
  sayVisible();

  const runLead = async () => {
    leading = true;
    // A new stream tab doesn't know who is visible yet: every tab answers the roll call
    others.clear();
    post({ t: 'roll' });
    try {
      await handlers.lead(stop.signal);
    } finally {
      leading = false;
    }
  };

  if (channel && host.locks) {
    host.locks
      .request(LOCK_NAME, { signal: stop.signal }, () => (stop.signal.aborted ? undefined : runLead()))
      .catch(() => {
        // Aborted while waiting (sign out, a new person): nothing to release
      });
  } else {
    void runLead();
  }

  return {
    get leading() {
      return leading;
    },
    shared: channel !== null,
    post,
    anyVisible: () => host.isVisible() || [...others.values()].some(Boolean),
    close: () => {
      if (closed) return;
      post({ t: 'gone', tab });
      closed = true;
      stop.abort();
      offVisibility();
      offHide();
      channel?.close();
    },
  };
}
