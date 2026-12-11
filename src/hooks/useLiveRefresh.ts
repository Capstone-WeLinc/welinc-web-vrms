import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react';
import { BACKGROUND, type BackgroundCall } from '../lib/api/background';
import { createRefreshScheduler, SAFETY_REFRESH_MS, type RefreshMode } from '../lib/live/refreshScheduler';
import { isStreamLive, onNotificationEvent, onStreamLive } from '../lib/notifications/notificationStore';
import { useVisiblePoll } from './useVisiblePoll';

export type LiveRefreshOptions = {
  enabled: boolean;
  /** `detail` waits 250 ms and merges; `list` refetches at once, then at most every 1.5 s. */
  mode: RefreshMode;
  /** `detail` only: merge signals for this long instead of 250 ms. */
  windowMs?: number;
  /** The ticket page: only signals naming this ticket (or "all") count. */
  ticketId?: string;
  /** Any ticket signal counts. */
  anyTicket?: boolean;
  /** This queue's signals count too. */
  queue?: string;
};

/**
 * Spec 0037, AC-5 to AC-8: refetches when the notification stream says something this page shows
 * has changed. While the stream is down it falls back to today's 3 second poll (`useVisiblePoll`),
 * and when the stream comes back, or the server sends a resync, it refetches once. A live page
 * also refreshes quietly every 60 seconds while visible, for changes that write no audit row.
 * `refresh` rejects on failure; keeping the data on screen is the caller's job.
 */
export function useLiveRefresh(refresh: (call: BackgroundCall) => Promise<unknown>, options: LiveRefreshOptions) {
  const { enabled, mode, windowMs, ticketId, anyTicket, queue } = options;
  const live = useSyncExternalStore(onStreamLive, isStreamLive, () => false);
  const run = useEffectEvent(refresh);
  const wasDown = useRef(false);

  // AC-8: the old poll is the fallback engine
  useVisiblePoll(refresh, enabled && !live);

  useEffect(() => {
    if (!enabled) return;
    if (!live) {
      wasDown.current = true;
      return;
    }
    const scheduler = createRefreshScheduler({ run: () => run(BACKGROUND), mode, windowMs, isHidden: () => document.hidden });
    const offEvents = onNotificationEvent((event) => {
      if (event.type === 'ticket') {
        if (event.all || anyTicket || (ticketId !== undefined && event.ids?.includes(ticketId))) scheduler.signal();
      } else if (event.type === 'queue') {
        if (queue !== undefined && event.q === queue) scheduler.signal();
      } else if (event.type === 'resync') {
        scheduler.signal();
      }
    });
    const onVisibility = () => scheduler.becameVisible();
    document.addEventListener('visibilitychange', onVisibility);
    // AC-6: the safety refresh, only while visible
    const safety = window.setInterval(() => {
      if (!document.hidden) scheduler.signal();
    }, SAFETY_REFRESH_MS);
    // AC-8: the stream just came back: one refetch for whatever was missed (not on a first mount)
    if (wasDown.current) scheduler.signal();
    wasDown.current = false;
    return () => {
      scheduler.stop();
      offEvents();
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(safety);
    };
  }, [enabled, live, mode, windowMs, ticketId, anyTicket, queue]);
}
