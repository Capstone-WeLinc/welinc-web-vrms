import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getMechanicOpenTickets, type MechanicOpenTickets } from '../../../lib/api/vrmsConfigApi';

export type OpenTicketsState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: MechanicOpenTickets };

/**
 * Spec 0050, AC-14 and AC-24: a roster person's open tickets for the dialog. Loads when `enabled`
 * (on the roster), again on `reload`; a reload keeps the last rows while it runs.
 */
export function useOpenTickets(authUserId: string, enabled: boolean) {
  const [state, setState] = useState<OpenTicketsState>({ status: enabled ? 'loading' : 'idle' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    getMechanicOpenTickets(authUserId).then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data });
      },
      (err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: getApiErrorMessage(err, 'Couldn’t load their tickets.') });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [authUserId, enabled, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);
  // Turned on after the first render (the workload landed later): loading until the first answer
  const shown: OpenTicketsState = !enabled ? { status: 'idle' } : state.status === 'idle' ? { status: 'loading' } : state;
  return { state: shown, reload, retry };
}
