import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errors';
import { getSavedReports, type SavedReport } from '@/lib/api/reportsApi';

/** The caller's saved reports and the shared ones (spec 0041, AC-29). */
export function useSavedReports() {
  const [items, setItems] = useState<SavedReport[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    getSavedReports()
      .then((list) => {
        setItems(list);
        setError('');
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Saved reports could not be loaded.')));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, error, reload };
}
