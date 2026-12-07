import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errors';
import { getSubscriptions, type Subscription } from '@/lib/api/reportsApi';

/** The caller's subscriptions (spec 0041, AC-40). */
export function useSubscriptions() {
  const [items, setItems] = useState<Subscription[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    getSubscriptions()
      .then((list) => {
        setItems(list);
        setError('');
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Your scheduled reports could not be loaded.')));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, error, reload };
}
