import { useCallback, useEffect, useState } from 'react';
import { getApiErrorMessage } from '@/lib/api/errors';
import { getReportCatalog, type ReportInfo } from '@/lib/api/reportsApi';

/** The catalog entry of one report: its filters, columns and default sort. A missing key means no access or no such report. */
export function useReportInfo(key: string) {
  const [state, setState] = useState<{ reports: ReportInfo[] | null; error: string }>({ reports: null, error: '' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    getReportCatalog()
      .then((reports) => current && setState({ reports, error: '' }))
      .catch((err) => current && setState({ reports: null, error: getApiErrorMessage(err, 'The report could not be loaded.') }));
    return () => {
      current = false;
    };
  }, [attempt]);
  const retry = useCallback(() => {
    setState({ reports: null, error: '' });
    setAttempt((n) => n + 1);
  }, []);
  return { info: state.reports?.find((r) => r.key === key) ?? null, loaded: state.reports !== null, error: state.error, retry };
}
