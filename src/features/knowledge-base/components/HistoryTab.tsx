import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '../../../components/shared/ErrorState';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { getVersions, type KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { formatReadableDate } from '../../../lib/utils/format';
import { useLoad } from '../hooks/useLoad';
import { formatDay } from '../lib/entryFormat';
import { statusChangeLabel } from '../lib/history';
import { RestoreDialog } from './RestoreDialog';
import { VersionSheet, type VersionView } from './VersionSheet';

// The key is `id|updatedAt`, so History refetches after the guide changes.
const fetchVersions = (key: string) => getVersions(key.split('|')[0]);

interface HistoryTabProps {
  entry: KnowledgeEntryDetail;
  canRestore: boolean;
  onRestored: () => void;
}

/** Versions, status changes and the open tickets left on an older version (spec 0044, AC-18). Editors only. */
export function HistoryTab({ entry, canRestore, onRestored }: HistoryTabProps) {
  const history = useLoad(`${entry.id}|${entry.updatedAt}`, fetchVersions, 'The history didn’t load.');
  const [view, setView] = useState<VersionView | null>(null);
  const [restoring, setRestoring] = useState<number | null>(null);

  if (history.state === 'error') {
    return <ErrorState kind="tile" subject="history" title="Couldn’t load the history." message={history.errorMessage ?? ''} onRetry={history.retry} retryText="Retry" />;
  }
  if (history.state === 'loading' || !history.data) {
    return (
      <Card aria-hidden="true" className="gap-3 p-5">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </Card>
    );
  }

  const { versions, statusChanges, olderTickets } = history.data;
  const hasSide = statusChanges.length > 0 || olderTickets.length > 0;
  return (
    <div className={hasSide ? 'grid gap-4 lg:grid-cols-3 lg:items-start' : 'flex flex-col gap-4'}>
      <Card className={hasSide ? 'gap-3 p-5 lg:col-span-2' : 'gap-3 p-5'}>
        <h2 className="text-group font-semibold text-foreground">Versions</h2>
        {versions.length === 0 ? (
          <p className="text-body text-muted-foreground">No versions yet. The first one is made when the guide is published.</p>
        ) : (
          <ol className="flex flex-col divide-y divide-divider">
            {versions.map((v) => (
              <li key={v.number} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-foreground tabular-nums">
                    <span className="font-semibold">v{v.number}</span>
                    {v.current && <span className="inline-flex h-6 items-center rounded-md bg-primary/10 px-2 text-caption font-semibold text-primary">Current</span>}
                    <span>{formatReadableDate(v.publishedAt)}</span>
                    <span className="text-muted-foreground">{v.publishedByName ?? v.publishedByEmail}</span>
                  </p>
                  {v.note && <p className="text-caption break-words text-muted-foreground">{v.note}</p>}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setView({ number: v.number, compare: false })}>
                    View
                  </Button>
                  {!v.current && (
                    <Button variant="ghost" size="sm" onClick={() => setView({ number: v.number, compare: true })}>
                      Compare with current
                    </Button>
                  )}
                  {!v.current && canRestore && (
                    <Button variant="outline" size="sm" onClick={() => setRestoring(v.number)}>
                      Restore
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>
      {hasSide && (
        <Card className="gap-5 p-5">
          {olderTickets.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-group font-semibold text-foreground tabular-nums">
                {olderTickets.length === 1 ? '1 open ticket uses' : `${olderTickets.length} open tickets use`} an older version
              </h2>
              <ul className="flex flex-col divide-y divide-divider">
                {olderTickets.map((t) => (
                  <li key={t.issueId} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 flex-col">
                      <Link
                        to={`/repairs/${t.ticketId}`}
                        className="rounded-md font-mono text-caption font-medium text-muted-strong outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {t.repairNumber}
                      </Link>
                      <span className="text-caption text-muted-foreground tabular-nums">On v{t.version}</span>
                    </div>
                    <StatusBadge status={t.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {statusChanges.length > 0 && (
            <section className="flex flex-col gap-2">
              <h2 className="text-group font-semibold text-foreground">Status changes</h2>
              <ul className="flex flex-col divide-y divide-divider">
                {statusChanges.map((c) => (
                  <li key={c.id} className="py-2 first:pt-0 last:pb-0">
                    <p className="text-body font-medium text-foreground">{statusChangeLabel(c)}</p>
                    <p className="text-caption text-muted-foreground tabular-nums">
                      {c.actorName ?? c.actorEmail ?? 'System'}, {formatDay(c.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </Card>
      )}
      <VersionSheet entryId={entry.id} view={view} onClose={() => setView(null)} />
      {restoring != null && (
        <RestoreDialog
          key={restoring}
          entryId={entry.id}
          number={restoring}
          onClose={() => setRestoring(null)}
          onRestored={() => {
            setRestoring(null);
            history.retry();
            onRestored();
          }}
        />
      )}
    </div>
  );
}
