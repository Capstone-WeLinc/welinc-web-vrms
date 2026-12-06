import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RecordNotFound } from '../../../components/shared/RecordNotFound';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useCan } from '../../../lib/permissions/usePermissions';
import { EntryDetailSkeleton } from '../components/EntryDetailSkeleton';
import type { UsageRange } from '../../../lib/api/knowledgeApi';
import { DraftBanner } from '../components/DraftBanner';
import { GuideHeader } from '../components/GuideHeader';
import { GUIDE_TABS } from '../lib/guideHeadline';
import { GuideMainCard, GuideSideCard } from '../components/GuideOverview';
import { HistoryTab } from '../components/HistoryTab';
import { SuggestDialog } from '../components/SuggestDialog';
import { UsageTab } from '../components/UsageTab';
import { formatReadableDate } from '../../../lib/utils/format';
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
  const canPublish = useCan('knowledge.publish');
  const suggests = useCan('knowledge.suggest') && !isEditor;
  const entry = useEntry(entryId);
  const back = backTo((location.state as { from?: unknown } | null)?.from);
  const [suggesting, setSuggesting] = useState(false);
  const [params, setParams] = useSearchParams();
  const [range, setRange] = useState<UsageRange>({ period: '12m', from: '', to: '' });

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
      <div>{body}</div>
    );
  }

  const data = entry.data;
  const asked = params.get('tab');
  const tab = isEditor ? (GUIDE_TABS.find((t) => t.id === asked)?.id ?? 'overview') : 'overview';
  return (
    <div key={data.id}>
      {isEditor && <DraftBanner entry={data} onDiscarded={entry.retry} />}
      <GuideHeader
        entry={data}
        isEditor={isEditor}
        canPublish={canPublish}
        suggests={suggests}
        onSuggest={() => setSuggesting(true)}
        tab={tab}
        onTab={(t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })}
        onChanged={entry.replace}
        onStale={entry.retry}
      />
      {data.openUnsafe && (
        <section aria-label="Flagged unsafe" className="mb-4 flex items-start gap-2.5 rounded-lg border border-error bg-error-bg px-3 py-2">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
          <p className="text-body text-foreground">
            <span className="font-semibold">Flagged unsafe on {formatReadableDate(data.openUnsafe.flaggedAt)}: under review.</span>
            {data.openUnsafe.note && <> {data.openUnsafe.note}</>}
          </p>
        </section>
      )}
      {tab === 'usage' ? (
        <UsageTab entryId={data.id} range={range} onRange={setRange} canDecide={canPublish} />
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
