import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { DateRangeFilter } from '../../../components/shared/date-range/DateRangeFilter';
import { DATE_PRESETS, resolveRange, type DateRangeValue } from '../../../components/shared/date-range/dateRange';
import { AI_FLAG_REASONS } from '../../../lib/api/aiApi';
import { getAiOutcomes, type AiOutcomes } from '../../../lib/api/analyticsApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { formatDate } from '../../../lib/utils/format';
import type { AnalyticsData } from '../hooks/useAnalyticsData';
import { ChartCard, EmptyState, KpiCard, SectionGate } from './ChartPrimitives';

const FEATURES: Record<string, string> = { SUGGEST: 'Suggestions', TIDY: 'Note tidying', DRAFT: 'Guide drafts', HINTS: 'Typing hints', SEARCH: 'Search', EMBED: 'Matching by meaning' };
const percent = (value: number | null) => (value == null ? 'None yet' : `${value}%`);

function Rows({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="flex flex-col divide-y divide-divider">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 py-2 text-body">
          <dt className="min-w-0 break-words text-muted-foreground">{label}</dt>
          <dd className="font-semibold text-foreground tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Details({ details }: { details: AiOutcomes['details'] }) {
  const { calls, flagsByReason, topFixes, repeatAfterUseRate } = details;
  const flags = AI_FLAG_REASONS.filter((r) => flagsByReason[r.value]).map((r): [string, number] => [r.label, flagsByReason[r.value]]);
  return (
    <div className="grid grid-cols-1 gap-4 *:min-w-0 lg:grid-cols-3">
      <ChartCard title="AI calls">
        <Rows
          rows={[
            ['Calls', calls.total],
            ['Failures', calls.failures],
            ['Average time', `${(calls.averageMs / 1000).toFixed(1)} s`],
            ...Object.entries(calls.byFeature).map(([feature, n]): [string, number] => [FEATURES[feature] ?? feature, n]),
          ]}
        />
        {!calls.coversPeriod && <p className="mt-2 text-caption text-muted-foreground tabular-nums">Calls are kept only since {formatDate(calls.from)}.</p>}
      </ChartCard>
      <ChartCard title="After use and flags">
        <Rows rows={[['Used, then the problem came back', percent(repeatAfterUseRate)], ...flags]} />
        {flags.length === 0 && <p className="mt-2 text-caption text-muted-foreground">Nothing flagged.</p>}
      </ChartCard>
      <ChartCard title="Most suggested guides">
        {topFixes.length === 0 ? (
          <EmptyState label="No guides suggested yet" />
        ) : (
          <table className="w-full text-small">
            <thead>
              <tr className="text-left text-label text-muted-foreground">
                <th className="py-1 font-medium">Guide</th>
                <th className="py-1 text-right font-medium">Shown</th>
                <th className="py-1 text-right font-medium">Used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {topFixes.map((fix) => (
                <tr key={fix.entryId}>
                  <td className="py-1.5 break-words">
                    <Link to={`/knowledge-base/${fix.entryId}`} className="font-medium text-foreground hover:underline">
                      {fix.name}
                    </Link>
                  </td>
                  <td className="py-1.5 text-right tabular-nums">{fix.shown}</td>
                  <td className="py-1.5 text-right tabular-nums">{fix.used}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </ChartCard>
    </div>
  );
}

// The server reads a missing `from` as its own 90 days, so All time isn't offered
const PRESETS = DATE_PRESETS.filter((p) => p.value !== 'all');
const DEFAULT_RANGE: DateRangeValue = { preset: '90d', from: '', to: '' };

type Picked = { key: string; data: AiOutcomes | null; error: string };

/** The AI tab (spec 0042, AC-26): one headline for the picked period, the rest behind Details. */
export function AiInsightsTab({ aiOutcomes, sections, retry }: AnalyticsData) {
  const [open, setOpen] = useState(false);
  const [range, setRange] = useState(DEFAULT_RANGE);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [attempt, setAttempt] = useState(0);
  const resolved = resolveRange(range);
  // Until a custom range is complete and in order, the last 90 days stay on screen
  const key =
    range.preset !== '90d' && resolved.status === 'ready' ? JSON.stringify({ from: resolved.from, to: resolved.to }) : '';

  // `aiOutcomes` changes on the page's Refresh, which reloads a picked period too
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getAiOutcomes(JSON.parse(key) as { from?: string; to?: string })
      .then((data) => {
        if (!cancelled) setPicked({ key, data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) setPicked({ key, data: null, error: getApiErrorMessage(err, 'This section didn’t load.') });
      });
    return () => {
      cancelled = true;
    };
  }, [key, attempt, aiOutcomes]);

  const current = picked?.key === key ? picked : null;
  const outcomes = key ? (current?.data ?? null) : aiOutcomes;
  const state = !key
    ? sections.aiOutcomes
    : { status: current ? (current.error ? ('error' as const) : ('ready' as const)) : ('loading' as const), error: current?.error ?? '' };
  const period = !key ? 'last 90 days' : range.preset === 'month' ? 'this month' : range.preset === 'year' ? 'this year' : 'in the picked dates';
  const reload = () => {
    if (!key) return retry('aiOutcomes');
    setPicked(null);
    setAttempt((n) => n + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="self-start">
        <DateRangeFilter
          value={range}
          onChange={setRange}
          presets={PRESETS}
          error={resolved.status === 'invalid' ? resolved.error : undefined}
        />
      </div>
      <SectionGate state={state} onRetry={reload} height={300}>
        {outcomes && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                label="AI suggestions used"
                value={percent(outcomes.headline.usedRate)}
                note={`${outcomes.headline.used} of ${outcomes.headline.shown} shown, ${period}`}
              />
            </div>
            <Button variant="outline" size="sm" className="self-start" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open ? 'Hide details' : 'Details'}
            </Button>
            {open && <Details details={outcomes.details} />}
          </div>
        )}
      </SectionGate>
    </div>
  );
}
