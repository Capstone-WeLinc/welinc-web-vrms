import { useCallback, useEffect, useState } from 'react';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import {
  getFavoriteReports,
  getRecentExports,
  getReportCatalog,
  setFavoriteReport,
  type RecentExport,
  type ReportInfo,
} from '@/lib/api/reportsApi';

/** The catalog, the starred reports (AC-44) and the recent exports (AC-45), each on its own call. */
export function useReportsLanding() {
  const [reports, setReports] = useState<ReportInfo[] | null>(null);
  const [error, setError] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [exports, setExports] = useState<RecentExport[] | null>(null);
  const [exportsError, setExportsError] = useState('');

  const fetchCatalog = useCallback(() => {
    getReportCatalog()
      .then(setReports)
      .catch((err) => setError(getApiErrorMessage(err, 'The reports could not be loaded.')));
  }, []);

  const fetchExports = useCallback(() => {
    getRecentExports()
      .then((list) => {
        setExports(list);
        setExportsError('');
      })
      .catch((err) => setExportsError(getApiErrorMessage(err, 'Your exports could not be loaded.')));
  }, []);

  const loadCatalog = useCallback(() => {
    setError('');
    fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    fetchCatalog();
    fetchExports();
    // A failure leaves no stars; the toggle still reports its own errors
    getFavoriteReports().then(setFavorites).catch(() => {});
  }, [fetchCatalog, fetchExports]);

  const toggleFavorite = async (key: string) => {
    const on = !favorites.includes(key);
    const apply = (add: boolean) => setFavorites((list) => (add ? [...list.filter((k) => k !== key), key] : list.filter((k) => k !== key)));
    apply(on);
    try {
      await setFavoriteReport(key, on);
    } catch (err) {
      apply(!on);
      showToast(getApiErrorMessage(err, 'Your favorite was not saved.'), 'error');
    }
  };

  return { reports, error, loadCatalog, favorites, toggleFavorite, exports, exportsError, loadExports: fetchExports };
}
