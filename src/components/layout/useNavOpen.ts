import { useState } from 'react';
import { useAuthStore } from '../../store/authStore';

/** Closed groups are remembered per user in this browser (QA polish, 2026-12-11; replaces spec 0027 AC-3's "nothing is remembered"). */
export function navClosedKey(userId: string) {
  return `welinc:nav-closed:${userId}`;
}

export function readClosed(key: string | null): readonly string[] {
  if (!key) return [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

function writeClosed(key: string | null, closed: readonly string[]) {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(closed));
  } catch {
    // Storage blocked (private mode): the choice just isn't remembered.
  }
}

/**
 * Spec 0027, AC-3: every page with sub pages starts open, and only its chevron closes or opens it.
 * A group you closed stays closed across pages and reloads. The state is the list of closed parents.
 */
export function useNavOpen() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const key = userId ? navClosedKey(userId) : null;
  const [state, setState] = useState(() => ({ key, closed: readClosed(key) }));
  // Another person signed in on this tab: read their choice.
  if (state.key !== key) setState({ key, closed: readClosed(key) });

  return {
    isOpen: (parent: string) => !state.closed.includes(parent),
    setOpen: (parent: string, next: boolean) => {
      const closed = next
        ? state.closed.filter((entry) => entry !== parent)
        : state.closed.includes(parent)
          ? state.closed
          : [...state.closed, parent];
      setState({ key, closed });
      writeClosed(key, closed);
    },
  };
}
