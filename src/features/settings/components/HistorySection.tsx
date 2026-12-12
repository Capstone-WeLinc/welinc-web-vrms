import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { EmptyState } from '../../../components/shared/EmptyState';
import { ErrorState } from '../../../components/shared/ErrorState';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { getSettingChanges, type HistoryChange, type HistoryKind } from '../../../lib/api/settingsApi';
import { useSettings } from '../hooks/useSettings';
import { changesByDay, HISTORY_PAGE_SIZE, timeKeysOf, unitsByKey } from '../lib/changes';
import { ChangeList } from './ChangeList';
import { SettingsCard } from './SettingsCard';

const FILTERS: { value: HistoryKind; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'setting', label: 'Settings' },
  // Suite spec 0013, AC-30: permission changes are in the portal's Permissions view now
  { value: 'lookup', label: 'Lookup lists' },
];

type Load = { kind: HistoryKind; attempt: number };
type Page = (Load & { rows: HistoryChange[]; next: string | null }) | (Load & { error: string });
/** A Load more in flight or failed, for the page it was asked on. */
type More = Load & { loading: boolean; error: string | null };

const sameLoad = (a: Load | null, b: Load) => a !== null && a.kind === b.kind && a.attempt === b.attempt;

/** Spec 0012, AC-26: setting and lookup changes merged, newest first, 20 per page. */
export function HistorySection() {
  const [kind, setKind] = useState<HistoryKind>('all');
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<Page | null>(null);
  const [more, setMore] = useState<More | null>(null);
  // Only for the units beside each value; the history shows without them if this fails
  const settings = useSettings();
  const catalog = settings.data?.settings ?? [];
  const units = unitsByKey(catalog);
  const timeKeys = timeKeysOf(catalog);

  useEffect(() => {
    let cancelled = false;
    getSettingChanges({ kind, limit: HISTORY_PAGE_SIZE })
      .then((res) => {
        if (!cancelled) setPage({ kind, attempt, rows: res.data, next: res.nextCursor });
      })
      .catch((err) => {
        if (!cancelled) setPage({ kind, attempt, error: getApiErrorMessage(err, 'Could not load the change history.') });
      });
    return () => {
      cancelled = true;
    };
  }, [kind, attempt]);

  const current = sameLoad(page, { kind, attempt }) ? page : null;
  const currentMore = sameLoad(more, { kind, attempt }) ? more : null;

  const loadMore = async () => {
    if (!current || 'error' in current || !current.next) return;
    const at: Load = { kind: current.kind, attempt: current.attempt };
    setMore({ ...at, loading: true, error: null });
    try {
      const res = await getSettingChanges({ kind: at.kind, limit: HISTORY_PAGE_SIZE, cursor: current.next });
      // A filter switched while this loaded has its own page now; leave it alone
      setPage((prev) =>
        prev && sameLoad(prev, at) && !('error' in prev) ? { ...prev, rows: [...prev.rows, ...res.data], next: res.nextCursor } : prev,
      );
      setMore((prev) => (sameLoad(prev, at) ? null : prev));
    } catch (err) {
      const error = getApiErrorMessage(err, 'Could not load more changes.');
      setMore((prev) => (sameLoad(prev, at) ? { ...at, loading: false, error } : prev));
    }
  };

  let body;
  if (!current) {
    body = (
      <div className="flex flex-col gap-3 border-t border-divider p-4 md:px-5" aria-busy="true" aria-label="Loading change history">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-11 w-full" />
        ))}
      </div>
    );
  } else if ('error' in current) {
    return (
      <div className="flex flex-col gap-4">
        <KindFilter kind={kind} onKind={setKind} />
        <ErrorState kind="page" title="Couldn’t load the change history." message={current.error} onRetry={() => setAttempt((n) => n + 1)} retryText="Retry" />
      </div>
    );
  } else if (current.rows.length === 0) {
    body = <EmptyState title="No changes yet." description="Setting and lookup list changes show here." icon={History} />;
  } else {
    body = (
      <>
        {changesByDay(current.rows).map((day) => (
          <section key={day.key} aria-label={day.label}>
            <h4 className="border-t border-divider bg-table-head px-4 py-2 text-label text-muted-strong md:px-5">{day.label}</h4>
            <ChangeList changes={day.changes} units={units} timeKeys={timeKeys} timeOnly />
          </section>
        ))}
        {(current.next || currentMore?.error) && (
          <div className="flex flex-wrap items-center gap-3 border-t border-divider px-4 py-3 md:px-5">
            {current.next && (
              <Button type="button" variant="outline" className="h-11 md:h-9" onClick={loadMore} loading={currentMore?.loading === true}>
                Load more
              </Button>
            )}
            {currentMore?.error && (
              <p role="alert" className="text-small text-destructive">
                {currentMore.error}
              </p>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <KindFilter kind={kind} onKind={setKind} />
      <SettingsCard title="All changes" help="Newest first, with who made each change and their note.">
        {body}
      </SettingsCard>
    </div>
  );
}

function KindFilter({ kind, onKind }: { kind: HistoryKind; onKind: (kind: HistoryKind) => void }) {
  return (
    <SegmentedControl value={kind} onValueChange={(v) => onKind(v as HistoryKind)} aria-label="Show changes of" className="h-11 self-start md:h-10">
      {FILTERS.map((f) => (
        <SegmentedControlItem key={f.value} value={f.value}>
          {f.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
