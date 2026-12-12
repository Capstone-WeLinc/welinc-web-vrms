import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Brings the group or setting in the address (`#due-dates`, `#tickets.due_soon_hours`) into view and
 * moves focus there, once the settings are on the page and again for each jump link.
 */
export function useSettingAnchor(ready: boolean) {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!ready || hash.length < 2) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    target.scrollIntoView();
    target.querySelector<HTMLElement>('[data-anchor-focus]')?.focus({ preventScroll: true });
  }, [ready, hash, key]);
}

/** The id of the group at the top of the window, for the jump links' underline. `ids` is comma joined. */
export function useGroupInView(ids: string): string {
  const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        setSeen((prev) => {
          const next = new Set(prev);
          for (const entry of entries) {
            if (entry.isIntersecting) next.add(entry.target.id);
            else next.delete(entry.target.id);
          }
          return next;
        }),
      // Only the part of the window under the top bar counts
      { rootMargin: '-64px 0px -50% 0px' },
    );
    for (const id of ids.split(',')) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [ids]);
  const list = ids.split(',');
  return list.find((id) => seen.has(id)) ?? list[0];
}
