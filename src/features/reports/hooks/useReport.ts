import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errors';
import { getReportPreview, type ReportPreview } from '@/lib/api/reportsApi';

type Result = { id: string; data: ReportPreview | null; error: string; code: string };

/**
 * Spec 0041, AC-15: one page of one report. The request string is the identity: a change in it
 * starts a new load and the last page stays on screen until the new one lands, so the table
 * does not flash empty while a filter applies. An empty key asks for nothing.
 */
export function useReport(key: string, request: Record<string, string>) {
  const id = `${key}?${new URLSearchParams(request)}`;
  const [result, setResult] = useState<Result | null>(null);
  const [last, setLast] = useState<ReportPreview | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!key) return;
    let current = true;
    getReportPreview(key, Object.fromEntries(new URLSearchParams(id.slice(key.length + 1))))
      .then((data) => {
        if (!current) return;
        setResult({ id, data, error: '', code: '' });
        setLast(data);
      })
      .catch((err) => {
        if (!current) return;
        const code = (err as { response?: { data?: { code?: string } } }).response?.data?.code ?? '';
        setResult({ id, data: null, error: getApiErrorMessage(err, 'The report could not be loaded.'), code });
      });
    return () => {
      current = false;
    };
  }, [key, id, attempt]);

  const retry = useCallback(() => {
    setResult(null);
    setAttempt((n) => n + 1);
  }, []);

  const settled = result?.id === id ? result : null;
  return {
    data: settled?.data ?? null,
    /** The previous answer, while a new one loads */
    stale: last,
    loading: !settled,
    error: settled?.error ?? '',
    code: settled?.code ?? '',
    retry,
  };
}
