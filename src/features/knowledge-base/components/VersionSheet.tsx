import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ErrorState } from '../../../components/shared/ErrorState';
import { getVersion, type ListChange, type VersionDetail } from '../../../lib/api/knowledgeApi';
import { useLoad } from '../hooks/useLoad';
import { formatDay } from '../lib/entryFormat';
import { versionFieldLabel } from '../lib/history';
import { GuideMainCard } from './GuideOverview';

export interface VersionView {
  number: number;
  compare: boolean;
}

const fetchVersion = (key: string) => {
  const [id, number, compare] = key.split('|');
  return getVersion(id, Number(number), compare === 'compare');
};

const CHANGE = {
  added: { label: 'Added', tone: 'bg-success-bg text-success' },
  removed: { label: 'Removed', tone: 'bg-error-bg text-error' },
  reworded: { label: 'Reworded', tone: 'bg-warning-bg text-warning-text' },
} as const;

function Changes({ title, rows }: { title: string; rows: ListChange[] }) {
  if (rows.every((r) => r.type === 'same')) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-group font-semibold text-foreground">{title}</h3>
      <ul className="flex flex-col divide-y divide-divider">
        {rows.map((r, i) => (
          <li key={i} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0 text-body break-words">
              {r.type === 'reworded' && <p className="text-muted-foreground line-through">{r.from}</p>}
              <p className={cn(r.type === 'removed' ? 'text-muted-foreground line-through' : 'text-foreground')}>{r.to ?? r.from}</p>
            </div>
            {r.type !== 'same' && (
              <span className={cn('inline-flex h-6 shrink-0 items-center rounded-md px-2 text-caption font-semibold', CHANGE[r.type].tone)}>{CHANGE[r.type].label}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Comparison({ diff }: { diff: NonNullable<VersionDetail['diff']> }) {
  const unchanged = diff.fields.length === 0 && [...diff.steps, ...diff.parts].every((r) => r.type === 'same');
  if (unchanged) return <p className="text-muted-foreground">This version reads the same as the current one.</p>;
  return (
    <>
      <Changes title="Steps" rows={diff.steps} />
      <Changes title="Typical parts" rows={diff.parts} />
      {diff.fields.map((f) => (
        <section key={f.field} className="flex flex-col gap-1">
          <h3 className="text-caption font-medium text-muted-strong">{versionFieldLabel(f.field)}</h3>
          <p className="break-words whitespace-pre-line text-foreground">
            {f.before || 'Empty'} → {f.after || 'Empty'}
          </p>
        </section>
      ))}
    </>
  );
}

/** One version, read only, or what changed from it to the live guide (spec 0044, AC-18). */
export function VersionSheet({ entryId, view, onClose }: { entryId: string; view: VersionView | null; onClose: () => void }) {
  const key = view ? `${entryId}|${view.number}|${view.compare ? 'compare' : 'view'}` : null;
  const version = useLoad(key, fetchVersion, 'This version didn’t load.');
  const data = version.data;
  return (
    <Sheet open={view != null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="pr-14">
          <SheetTitle>{view?.compare ? `v${view.number} compared with current` : `Version ${view?.number ?? ''}`}</SheetTitle>
          <SheetDescription>
            {data ? `${data.content.name}, published ${formatDay(data.publishedAt)} by ${data.publishedByName ?? data.publishedByEmail}` : 'Read only'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-5 px-4 pb-6 text-body">
          {version.state === 'error' ? (
            <ErrorState kind="tile" subject="history" title="Couldn’t load this version." message={version.errorMessage ?? ''} onRetry={version.retry} retryText="Retry" />
          ) : !data ? (
            <Skeleton className="h-40 w-full" />
          ) : view?.compare && data.diff ? (
            <Comparison diff={data.diff} />
          ) : (
            <>
              <GuideMainCard entry={data.content} isEditor />
              {data.content.parts.length > 0 && (
                <section className="flex flex-col gap-2">
                  <h3 className="text-group font-semibold text-foreground">Typical parts</h3>
                  <ul className="divide-y divide-divider">
                    {data.content.parts.map((part) => (
                      <li key={part.id} className="flex justify-between gap-3 py-2">
                        <span className="min-w-0 break-words">
                          {part.name} <span className="text-muted-foreground tabular-nums">×{part.quantity}</span>
                        </span>
                        {part.partNumber && <span className="font-mono text-caption text-muted-foreground">{part.partNumber}</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
