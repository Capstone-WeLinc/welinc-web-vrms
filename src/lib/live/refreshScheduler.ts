// Spec 0037, AC-6 and AC-7: when a signal turns into a refetch. Pure timing, so it is tested with
// fake timers and the hook only wires it to the page.

/** AC-6: the ticket page waits this long, so signals inside the window merge into one request. */
export const DETAIL_WINDOW_MS = 250;
/** AC-6: lists, the dashboard and the queues refetch at once, then at most this often. */
export const LIST_INTERVAL_MS = 1_500;
/** AC-9: the sidebar counts use a slower interval. */
export const COUNTS_INTERVAL_MS = 2_000;
/** AC-6: the quiet refresh a live page keeps for changes that write no audit row. */
export const SAFETY_REFRESH_MS = 60_000;

export type RefreshMode = 'detail' | 'list';

export type RefreshScheduler = {
  /** A signal that matters to this page arrived. */
  signal: () => void;
  /** The tab became visible: refetch once if a signal came in while it was hidden. */
  becameVisible: () => void;
  stop: () => void;
};

export function createRefreshScheduler(options: {
  run: () => Promise<unknown>;
  mode: RefreshMode;
  /** For `list` mode: the gap between refetches (default `LIST_INTERVAL_MS`). */
  intervalMs?: number;
  /** For `detail` mode: how long signals merge before the refetch (default `DETAIL_WINDOW_MS`). */
  windowMs?: number;
  isHidden: () => boolean;
}): RefreshScheduler {
  const interval = options.intervalMs ?? LIST_INTERVAL_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastRun = Number.NEGATIVE_INFINITY;
  let inFlight = false;
  let again = false;
  let stale = false;
  let stopped = false;

  const fire = () => {
    timer = undefined;
    if (stopped) return;
    if (inFlight) {
      again = true;
      return;
    }
    inFlight = true;
    lastRun = Date.now();
    options
      .run()
      .catch(() => undefined)
      .finally(() => {
        inFlight = false;
        if (again && !stopped) {
          again = false;
          request();
        }
      });
  };

  function request() {
    if (timer !== undefined) return;
    if (options.mode === 'detail') {
      timer = setTimeout(fire, options.windowMs ?? DETAIL_WINDOW_MS);
      return;
    }
    const wait = lastRun + interval - Date.now();
    if (wait <= 0) fire();
    else timer = setTimeout(fire, wait);
  }

  return {
    signal() {
      if (stopped) return;
      if (options.isHidden()) {
        stale = true;
        return;
      }
      request();
    },
    becameVisible() {
      if (!stale || stopped) return;
      stale = false;
      request();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
