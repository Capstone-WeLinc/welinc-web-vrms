import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { MessageSquarePlus, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { BackLink } from '../../../components/shared/BackLink';
import { RecordNotFound } from '../../../components/shared/RecordNotFound';
import { ErrorState } from '../../../components/shared/ErrorState';
import { PriorityBadge } from '../../../components/shared/PriorityBadge';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { useCan } from '../../../lib/permissions/usePermissions';
import { EntryActions } from '../components/EntryActions';
import { EntryDetailSkeleton } from '../components/EntryDetailSkeleton';
import type { UsagePeriod } from '../../../lib/api/knowledgeApi';
import { DraftBanner } from '../components/DraftBanner';
import { GuideMainCard, GuideSideCard } from '../components/GuideOverview';
import { HistoryTab } from '../components/HistoryTab';
import { SuggestDialog } from '../components/SuggestDialog';
import { MarkReviewedButton } from '../components/MarkReviewedButton';
import { UsageTab } from '../components/UsageTab';
import { formatDay, workTime } from '../lib/entryFormat';
import { useEntry } from '../hooks/useKnowledgeData';

/** The library passes its own URL as `state.from`, so Back returns to the same search (AC-12). */
function backTo(from: unknown) {
  return typeof from === 'string' && from.startsWith('/knowledge-base') ? from : '/knowledge-base';
}

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'usage', label: 'Usage' },
  { id: 'history', label: 'History' },
] as const;

/** One knowledge entry (spec 0007, AC-12 to AC-16). */
export function KnowledgeEntryPage() {
  const { entryId = '' } = useParams<{ entryId: string }>();
  const location = useLocation();
  const isEditor = useCan('knowledge.edit');
  const canPublish = useCan('knowledge.publish');
  const suggests = useCan('knowledge.suggest') && !isEditor;
  const entry = useEntry(entryId);
  const back = backTo((location.state as { from?: unknown } | null)?.from);
  const [suggesting, setSuggesting] = useState(false);
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = useState<UsagePeriod>('12m');

  if (entry.state === 'loading') return <EntryDetailSkeleton />;

  if (entry.state === 'error' || !entry.data) {
    // A mechanic opening a draft or inactive entry gets 404 too.
    const body =
      entry.errorCode === 404 || entry.errorCode === 400 ? (
        <RecordNotFound
          scenes="drawer"
          title="This entry isn’t available."
          line="It may have been deactivated, or the link is wrong."
          action={
            <Button asChild variant="outline">
              <Link to={back}>Back to the knowledge base</Link>
            </Button>
          }
        />
      ) : (
        <ErrorState kind="page" title="Couldn’t load this entry." message={entry.errorMessage ?? 'Check your connection, then try again.'} onRetry={entry.retry} retryText="Retry" />
      );
    return (
      <div>
        <BackLink to={back} label="Guides" />
        {body}
      </div>
    );
  }

  const data = entry.data;
  const work = workTime(data.stats);
  const asked = params.get('tab');
  const tab = isEditor ? (TABS.find((t) => t.id === asked)?.id ?? 'overview') : 'overview';
  return (
    <div key={data.id}>
      <BackLink to={back} label="Guides" />
      {isEditor && <DraftBanner entry={data} onDiscarded={entry.retry} />}
      <Card className="mb-4 gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="text-heading font-semibold tracking-tight break-words text-foreground">{data.name}</h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted-foreground">
              <span className="font-medium text-muted-strong">
                {data.category.name}
                {data.component && ` › ${data.component.name}`}
              </span>
              {data.version != null && <span className="tabular-nums">{`v${data.version}, updated ${formatDay(data.updatedAt)}`}</span>}
              <span className="inline-flex items-center gap-1.5">
                Suggested priority <PriorityBadge priority={data.suggestedPriority} />
              </span>
              {data.status !== 'ACTIVE' && <StatusBadge status={data.status} />}
            </p>
          </div>
          {isEditor ? (
            <EntryActions entry={data} onChanged={entry.replace} onStale={entry.retry} />
          ) : suggests ? (
            <Button variant="outline" size="touch" className="md:h-10 md:text-body" onClick={() => setSuggesting(true)}>
              <MessageSquarePlus aria-hidden="true" />
              Suggest a change
            </Button>
          ) : undefined}
        </div>
        {data.headline && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-divider pt-4">
            <div className="flex items-center gap-3">
              {data.headline.percent != null ? (
                <span className="text-display leading-none font-semibold tracking-tight text-foreground tabular-nums">{data.headline.percent}%</span>
              ) : null}
              <div className="flex flex-col">
                <span className="text-body font-semibold text-foreground">
                  {data.headline.percent != null ? 'fixed first time' : 'Not enough uses yet'}
                </span>
                <span className="text-caption text-muted-foreground tabular-nums">
                  {work ? `Usually ${work.value}, ${work.label.toLowerCase()}` : `${data.headline.uses} of ${data.headline.minUses} uses needed`}
                </span>
              </div>
            </div>
            {isEditor && data.needsReview && data.needsReview.length > 0 && (
              <div className="flex min-w-0 flex-1 items-center gap-3 border-l border-divider pl-6">
                <span className="shrink-0 rounded-md bg-warning-bg px-2 py-0.5 text-caption font-semibold text-warning-text">Needs review</span>
                <p className="min-w-0 text-body text-foreground">
                  {data.needsReview.map((r) => r.text).join('. ')}
                  {data.alsoWaiting && data.alsoWaiting.suggestedChanges + data.alsoWaiting.feedbackRows > 0 && (
                    <span className="block text-caption text-muted-foreground">
                      Also waiting: {data.alsoWaiting.suggestedChanges} suggested {data.alsoWaiting.suggestedChanges === 1 ? 'change' : 'changes'}, {data.alsoWaiting.feedbackRows} not followed or flag{' '}
                      {data.alsoWaiting.feedbackRows === 1 ? 'row' : 'rows'}
                    </span>
                  )}
                </p>
                {canPublish && <MarkReviewedButton entry={data} onDone={entry.retry} onStale={entry.retry} />}
              </div>
            )}
          </div>
        )}
        {isEditor && (
          <nav aria-label="Guide sections" className="-mb-5 flex gap-1 border-t border-divider">
            {TABS.map(({ id: t, label }) => (
              <button
                key={t}
                type="button"
                aria-current={tab === t ? 'page' : undefined}
                onClick={() => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })}
                className={cn(
                  'relative h-11 px-3 text-body font-medium outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                  tab === t ? 'font-semibold text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary' : 'text-muted-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </Card>
      {data.openUnsafe && (
        <section aria-label="Flagged unsafe" className="mb-4 flex items-start gap-2.5 rounded-lg border border-error bg-error-bg px-3 py-2">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
          <p className="text-body text-foreground">
            <span className="font-semibold">Flagged unsafe on {formatDay(data.openUnsafe.flaggedAt)}: under review.</span>
            {data.openUnsafe.note && <> {data.openUnsafe.note}</>}
          </p>
        </section>
      )}
      {tab === 'usage' ? (
        <UsageTab entryId={data.id} period={period} onPeriod={setPeriod} canDecide={canPublish} />
      ) : tab === 'history' ? (
        <HistoryTab entry={data} canRestore={canPublish} onRestored={entry.retry} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
          <div className="min-w-0 lg:col-span-2">
            <GuideMainCard entry={data} isEditor={isEditor} />
          </div>
          <GuideSideCard entry={data} />
        </div>
      )}
      {suggests && <SuggestDialog open={suggesting} onOpenChange={setSuggesting} kind="CHANGE" entryId={data.id} />}
    </div>
  );
}
