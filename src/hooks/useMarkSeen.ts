import { useEffect, useRef } from 'react';
import { markTicketSeen } from '../lib/api/repairApi';

/** Spec 0037, AC-14: at most one call this often per ticket page. */
export const SEEN_MIN_GAP_MS = 2_000;

/**
 * Spec 0037, AC-14: tells the server this person has seen the ticket up to `newestAt` (the newest
 * timeline entry loaded). Only while the tab is visible; a hidden tab sends it when shown again.
 * At most every 2 seconds, with the last value winning. A failure is ignored: the dot just stays.
 */
export function useMarkSeen(ticketId: string, newestAt: string | undefined) {
  const last = useRef({ at: 0, sent: '' });

  useEffect(() => {
    if (!newestAt) return;
    let timer: number | undefined;
    const send = () => {
      if (document.hidden || last.current.sent === `${ticketId}:${newestAt}`) return;
      const wait = last.current.at + SEEN_MIN_GAP_MS - Date.now();
      if (wait > 0) {
        timer = window.setTimeout(send, wait);
        return;
      }
      last.current = { at: Date.now(), sent: `${ticketId}:${newestAt}` };
      markTicketSeen(ticketId, newestAt).catch(() => undefined);
    };
    send();
    document.addEventListener('visibilitychange', send);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', send);
    };
  }, [ticketId, newestAt]);
}
