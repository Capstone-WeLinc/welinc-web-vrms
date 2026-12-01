import { useEffect, useState } from 'react';

// Spec 0037, AC-11 and AC-13: the landing flash, as phases. `hold` shows the tint for
// `--duration-land-hold` (2000 ms), `fade` lets it fade over `--duration-land` (1200 ms).
const HOLD_MS = 2_000;
const FADE_MS = 1_200;

export type FlashPhase = 'hold' | 'fade' | null;

/**
 * Runs one flash each time `trigger` changes to a new non-null value (null or undefined: nothing).
 * With reduced motion the tint shows with no fade and goes at once when the hold ends (AC-13).
 */
export function useFlashPhase(trigger: unknown): FlashPhase {
  const [state, setState] = useState<{ trigger: unknown; phase: FlashPhase }>({ trigger: undefined, phase: null });
  if (trigger !== state.trigger) {
    setState({ trigger, phase: trigger === null || trigger === undefined ? null : 'hold' });
  }

  useEffect(() => {
    if (state.phase !== 'hold') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    let end: number | undefined;
    const hold = window.setTimeout(() => {
      if (reduced) {
        setState((s) => (s.trigger === state.trigger ? { ...s, phase: null } : s));
        return;
      }
      setState((s) => (s.trigger === state.trigger ? { ...s, phase: 'fade' } : s));
      end = window.setTimeout(
        () => setState((s) => (s.trigger === state.trigger ? { ...s, phase: null } : s)),
        FADE_MS,
      );
    }, HOLD_MS);
    return () => {
      window.clearTimeout(hold);
      window.clearTimeout(end);
    };
  }, [state.phase, state.trigger]);

  return state.phase;
}

/** The props that draw a phase on an element (`index.css` holds the `.live-flash` rules). */
export function flashProps(phase: FlashPhase): { className?: string; 'data-flash'?: 'hold' | 'fade' } {
  return phase ? { className: 'live-flash', 'data-flash': phase } : {};
}
