import { useEffect, useRef } from 'react';

/**
 * Calls `onReach` when the returned sentinel scrolls into view inside its scroll box, so older
 * notifications load as you scroll (no Show more button). Off while `enabled` is false.
 */
export function useLoadOnScroll<T extends HTMLElement>(enabled: boolean, onReach: () => void) {
  const sentinel = useRef<T>(null);
  const reach = useRef(onReach);
  useEffect(() => {
    reach.current = onReach;
  });
  useEffect(() => {
    const node = sentinel.current;
    if (!enabled || !node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) reach.current();
      },
      { rootMargin: '0px 0px 160px 0px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return sentinel;
}
