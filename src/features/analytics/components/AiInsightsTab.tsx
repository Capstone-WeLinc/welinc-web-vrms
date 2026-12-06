import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AI_FLAG_REASONS } from '../../../lib/api/aiApi';
import type { AiOutcomes } from '../../../lib/api/analyticsApi';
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

/** The AI tab (spec 0042, AC-26): one headline over the last 90 days, the rest behind Details. */
export function AiInsightsTab({ aiOutcomes, sections, retry }: AnalyticsData) {
  const [open, setOpen] = useState(false);
  return (
    <SectionGate state={sections.aiOutcomes} onRetry={() => retry('aiOutcomes')} height={300}>
      {aiOutcomes && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 *:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="AI suggestions used"
              value={percent(aiOutcomes.headline.usedRate)}
              note={`${aiOutcomes.headline.used} of ${aiOutcomes.headline.shown} shown, last 90 days`}
            />
          </div>
          <Button variant="outline" size="sm" className="self-start" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? 'Hide details' : 'Details'}
          </Button>
          {open && <Details details={aiOutcomes.details} />}
        </div>
      )}
    </SectionGate>
  );
}
