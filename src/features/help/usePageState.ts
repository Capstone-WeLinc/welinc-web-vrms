import { useEffect, useRef } from 'react';
import { readPageState, type PageState } from './helpRules';

const CHECK_MS = 300;
/** A page still loading after this long gets no help opening by itself on this view. */
const GIVE_UP_MS = 20_000;

/**
 * Spec 0054, AC-1 and AC-9: watches the page until `opensNow` says yes (then `onOpen` runs once) or
 * it gives up (`onGiveUp`). Runs again for each new `viewKey` while `active`.
 */
export function useWhenPageAllows(
  active: boolean,
  viewKey: string,
  opensNow: (page: PageState) => boolean,
  onOpen: () => void,
  onGiveUp?: () => void,
) {
  const latest = useRef({ opensNow, onOpen, onGiveUp });
  useEffect(() => {
    latest.current = { opensNow, onOpen, onGiveUp };
  });

  useEffect(() => {
    if (!active) return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      const page = readPageState(document.getElementById('main'), document);
      if (latest.current.opensNow(page)) {
        window.clearInterval(timer);
        latest.current.onOpen();
      } else if (Date.now() - started > GIVE_UP_MS) {
        window.clearInterval(timer);
        latest.current.onGiveUp?.();
      }
    }, CHECK_MS);
    return () => window.clearInterval(timer);
  }, [active, viewKey]);
}
