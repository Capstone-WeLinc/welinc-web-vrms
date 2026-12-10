import { useEffect, useState } from 'react';
import { getDelivery, type DeliveryDetail } from '../../../lib/api/deliveriesApi';
import { getApiErrorStatus } from '../../../lib/api/errors';

type Loaded = { key: string } & ({ status: 'ready'; delivery: DeliveryDetail } | { status: 'missing' | 'error' });

export type DeliveryState =
  | { status: 'none' | 'loading' | 'missing' }
  | { status: 'ready'; delivery: DeliveryDetail }
  | { status: 'error'; retry: () => void };

/**
 * Spec 0029, AC-22: one message for the panel. `stamp` is the list row's state: when it moves, the
 * panel refetches quietly and keeps what it shows meanwhile.
 */
export function useDelivery(id: string | null, stamp: string) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = `${attempt}:${id ?? ''}`;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    getDelivery(id)
      .then((delivery) => {
        if (!cancelled) setLoaded({ key, status: 'ready', delivery });
      })
      .catch((err) => {
        if (!cancelled) setLoaded({ key, status: getApiErrorStatus(err) === 404 ? 'missing' : 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [id, key, stamp]);

  const current = loaded?.key === key ? loaded : null;
  let state: DeliveryState;
  if (!id) state = { status: 'none' };
  else if (!current) state = { status: 'loading' };
  else if (current.status === 'ready') state = { status: 'ready', delivery: current.delivery };
  else if (current.status === 'missing') state = { status: 'missing' };
  else state = { status: 'error', retry: () => setAttempt((n) => n + 1) };

  /** What Retry and Dismiss answered, shown without a second fetch. */
  const replace = (delivery: DeliveryDetail) => setLoaded({ key, status: 'ready', delivery });
  return { state, replace };
}
