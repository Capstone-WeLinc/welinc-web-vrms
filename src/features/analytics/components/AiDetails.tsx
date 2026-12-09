import { ErrorState } from '@/components/shared/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { AI_FLAG_REASONS } from '@/lib/api/aiApi';
import type { AiOutcomes, AnalyticsPeriodRange } from '@/lib/api/analyticsApi';
import { formatReadableDate } from '@/lib/utils/format';
import { useAiDetails } from '../hooks/useNumber';

const AI_FEATURE_LABELS: Record<string, string> = {
  SUGGEST: 'Suggestions',
  TIDY: 'Note tidying',
  DRAFT: 'Guide drafts',
  HINTS: 'Typing hints',
  SEARCH: 'Search',
  EMBED: 'Matching by meaning',
};

function DetailRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mt-2 flex flex-col divide-y divide-divider">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 py-1.5 text-body">
          <dt className="min-w-0 text-muted-foreground">{label}</dt>
          <dd className="shrink-0 font-semibold text-foreground tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AiDetailsContent({ data }: { data: AiOutcomes }) {
  const flagRows = AI_FLAG_REASONS.filter(
    (r) => (data.details.flagsByReason[r.value] ?? 0) > 0,
  ).map((r): [string, string] => [
    r.label,
    data.details.flagsByReason[r.value].toLocaleString('en-US'),
  ]);
  const cameBackValue =
    data.details.repeatAfterUseRate === null
      ? 'Too few suggestions'
      : `${data.details.repeatAfterUseRate}%`;

  return (
    <div className="mt-3 grid grid-cols-1 gap-6 md:grid-cols-2">
      <div>
        <h4 className="text-small font-semibold text-muted-strong">AI calls</h4>
        <DetailRows
          rows={[
            ['Calls', data.details.calls.total.toLocaleString('en-US')],
            ['Failures', data.details.calls.failures.toLocaleString('en-US')],
            ['Average time', `${(data.details.calls.averageMs / 1000).toFixed(1)} s`],
            ...Object.entries(data.details.calls.byFeature).map(
              ([feature, count]): [string, string] => [
                AI_FEATURE_LABELS[feature] ?? feature,
                count.toLocaleString('en-US'),
              ],
            ),
          ]}
        />
        {!data.details.calls.coversPeriod && (
          <p className="mt-2 text-caption text-muted-foreground tabular-nums">
            Calls are kept only since {formatReadableDate(data.details.calls.from)}.
          </p>
        )}
      </div>

      <div>
        <h4 className="text-small font-semibold text-muted-strong">After use and flags</h4>
        <DetailRows rows={[['Used and then came back', cameBackValue], ...flagRows]} />
        {flagRows.length === 0 && (
          <p className="mt-2 text-caption text-muted-foreground">Nothing flagged.</p>
        )}
      </div>
    </div>
  );
}

export function AiDetails({ period }: { period: Pick<AnalyticsPeriodRange, 'from' | 'to'> }) {
  const { data, loading, error, retry } = useAiDetails(period, true);

  return (
    <div className="mt-4 shrink-0 border-t border-divider pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-group text-foreground">AI details</h3>
        <span className="text-caption text-muted-foreground">All garages and issue types</span>
      </div>

      {error ? (
        <div className="mt-2">
          <ErrorState
            kind="tile"
            subject="charts"
            title="AI details didn’t load"
            message={error}
            onRetry={retry}
            retryText="Retry"
          />
        </div>
      ) : loading || !data ? (
        <div aria-busy="true" className="mt-3 grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : (
        <AiDetailsContent data={data} />
      )}
    </div>
  );
}
