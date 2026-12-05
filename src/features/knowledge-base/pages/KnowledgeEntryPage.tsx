import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { MessageSquarePlus } from 'lucide-react';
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
import { DraftBanner } from '../components/DraftBanner';
import { GuideMainCard, GuideSideCard } from '../components/GuideOverview';
import { SuggestDialog } from '../components/SuggestDialog';
import { formatDay, workTime } from '../lib/entryFormat';
import { useEntry } from '../hooks/useKnowledgeData';

/** The library passes its own URL as `state.from`, so Back returns to the same search (AC-12). */
function backTo(from: unknown) {
  return typeof from === 'string' && from.startsWith('/knowledge-base') ? from : '/knowledge-base';
}

/** One knowledge entry (spec 0007, AC-12 to AC-16). */
export function KnowledgeEntryPage() {
  const { entryId = '' } = useParams<{ entryId: string }>();
  const location = useLocation();
  const isEditor = useCan('knowledge.edit');
  const suggests = useCan('knowledge.suggest') && !isEditor;
  const entry = useEntry(entryId);
  const back = backTo((location.state as { from?: unknown } | null)?.from);
  const [suggesting, setSuggesting] = useState(false);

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
        {work && (
          <p className="border-t border-divider pt-3 text-caption text-muted-foreground tabular-nums">
            Usually <span className="font-semibold text-foreground">{work.value}</span>, {work.label.toLowerCase()}
          </p>
        )}
      </Card>
      <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 lg:col-span-2"><GuideMainCard entry={data} isEditor={isEditor} /></div>
        <GuideSideCard entry={data} />
      </div>
      {suggests && <SuggestDialog open={suggesting} onOpenChange={setSuggesting} kind="CHANGE" entryId={data.id} />}
    </div>
  );
}
