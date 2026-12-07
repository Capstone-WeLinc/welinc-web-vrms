import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errors';
import { getReportPreview, type ReportPreview } from '@/lib/api/reportsApi';
import { SAMPLE_COLUMNS } from '../lib/reports';

type Result = { key: string; data: ReportPreview | null; error: string };

/** AC-46: the selected report's first three rows and headline number, default period and sort. */
export function useReportSample(key: string) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const cols = SAMPLE_COLUMNS[key]?.join(',');
    getReportPreview(key, { limit: '3', ...(cols ? { cols } : {}) })
      .then((data) => current && setResult({ key, data, error: '' }))
      .catch((err) => current && setResult({ key, data: null, error: getApiErrorMessage(err, 'The preview could not be loaded.') }));
    return () => {
      current = false;
    };
  }, [key, attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((n) => n + 1);
  }, []);

  // An answer for another report is still loading for this one
  const mine = result?.key === key ? result : null;
  return { data: mine?.data ?? null, error: mine?.error ?? '', retry };
}
