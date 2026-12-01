import { useState, type ReactNode } from 'react';
import { flashProps, useFlashPhase } from '../../hooks/useFlashPhase';
import { isOwnRecent } from '../../lib/live/ownWrites';

/**
 * Spec 0037, AC-11 to AC-13: wraps one value and runs the landing flash when `watch` changes after
 * the first render (a background refetch). Nothing on the first load, and nothing for 3 seconds
 * after this person's own write to `ticketId`. Decoration only: it adds no text.
 */
export function LiveFlash({
  watch,
  ticketId,
  enabled = true,
  className,
  children,
}: {
  watch: unknown;
  ticketId?: string;
  enabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const key = JSON.stringify(watch ?? null);
  const [seen, setSeen] = useState<{ key: string; count: number | null }>({ key, count: null });
  if (seen.key !== key) {
    setSeen({ key, count: enabled && !isOwnRecent(ticketId) ? (seen.count ?? 0) + 1 : seen.count });
  }
  const props = flashProps(useFlashPhase(seen.count));
  return (
    <span {...props} className={[props.className, className].filter(Boolean).join(' ') || undefined}>
      {children}
    </span>
  );
}
