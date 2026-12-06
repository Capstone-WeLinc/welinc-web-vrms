import { useRef, useState } from 'react';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getEntries, searchEntries, type EntryListParams, type KnowledgeEntrySummary, type SearchParams } from '../../../lib/api/knowledgeApi';

type More = { key: string; rows: KnowledgeEntrySummary[]; loadedPages: number; loading: boolean; error: string | null };

/**
 * The batches after the first, for a list that loads as the reader scrolls. `key` names the filters
 * the first batch answered, so a new filter drops what was loaded (derived, no reset effect).
 * `list` is the first page's call, `search` its search twin while a search is typed.
 */
export function useMoreRows(key: string | null, list: EntryListParams | null, search: SearchParams | null) {
  const [state, setState] = useState<More | null>(null);
  const busy = useRef(false);
  const current = key != null && state?.key === key ? state : null;
  const loadedPages = current?.loadedPages ?? 1;

  const loadMore = () => {
    if (key == null || busy.current) return;
    busy.current = true;
    const page = loadedPages + 1;
    const prev = current ?? { key, rows: [], loadedPages: 1, loading: false, error: null };
    setState({ ...prev, loading: true, error: null });
    const request = search
      ? searchEntries({ ...search, page }).then((r) => r.data)
      : getEntries({ ...list!, page }).then((r) => r.data);
    request
      .then((rows) => setState({ key, rows: [...prev.rows, ...rows], loadedPages: page, loading: false, error: null }))
      .catch((err) => setState({ ...prev, loading: false, error: getApiErrorMessage(err, 'More guides didn’t load.') }))
      .finally(() => {
        busy.current = false;
      });
  };

  return { rows: current?.rows ?? [], loading: current?.loading ?? false, error: current?.error ?? null, loadMore };
}
