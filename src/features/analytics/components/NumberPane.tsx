import { useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/shared/ErrorState';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { AnalyticsNumberDetail, NumberKey } from '@/lib/api/analyticsApi';
import {
  buildDrillHref,
  buildPaneSentence,
  canStillComeBackNote,
  formatLegendRanges,
  isTotalNumber,
  NUMBER_META,
  tooFewText,
} from '../lib/numbers';
import { lumpSumNote, partsHeadline } from '../lib/parts';
import { AiDetails } from './AiDetails';
import { BreakdownBars } from './BreakdownBars';
import { ColumnsChart } from './ColumnsChart';
import { KeepOnHandCard, PartsLists } from './PartsLists';
import { TrendChart } from './TrendChart';

interface NumberPaneProps {
  numberKey: NumberKey;
  detail: AnalyticsNumberDetail | null;
  loading: boolean;
  error: string;
  closedRepairsCount?: number;
  garageId: string | null;
  categoryId: string | null;
  model?: string | null;
  hasFilters: boolean;
  canViewReports: boolean;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  onSelectGarage: (garageId: string) => void;
  onSelectModel?: (modelKey: string) => void;
  onResetFilters: () => void;
  onRetry: () => void;
}

const PANE_CARD =
  'flex min-h-0 flex-col overflow-y-auto rounded-xl border border-transparent bg-card p-4 text-card-foreground shadow-card md:p-5';

function TrendLegend({ current, previous, showPrevious }: { current: string; previous: string; showPrevious: boolean }) {
  return (
    <div aria-hidden="true" className="flex flex-wrap items-center gap-4 text-caption text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-5 rounded-full bg-chart-1" />
        {current}
      </span>
      {showPrevious && previous && (
        <span className="inline-flex items-center gap-1.5">
          <svg width={20} height={4} className="shrink-0">
            <line
              x1={1}
              y1={2}
              x2={19}
              y2={2}
              stroke="var(--chart-5)"
              strokeWidth={2}
              strokeDasharray="4 4"
            />
          </svg>
          {previous}
        </span>
      )}
    </div>
  );
}

function ColumnsLegend({ items }: { items: { label: string; swatchClass: string }[] }) {
  return (
    <div aria-hidden="true" className="flex flex-wrap items-center gap-4 text-caption text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span className={`size-2.5 rounded-xs ${item.swatchClass}`} />
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function NumberPane({
  numberKey,
  detail,
  loading,
  error,
  closedRepairsCount,
  garageId,
  categoryId,
  model = null,
  hasFilters,
  canViewReports,
  headingRef,
  onSelectGarage,
  onSelectModel,
  onResetFilters,
  onRetry,
}: NumberPaneProps) {
  const [aiDetailsOpen, setAiDetailsOpen] = useState(false);
  const meta = NUMBER_META[numberKey];

  if (error) {
    return (
      <section aria-label={meta.label} className={`${PANE_CARD} justify-center`}>
        <ErrorState
          kind="tile"
          subject="charts"
          title="This number didn’t load"
          message={error}
          onRetry={onRetry}
          retryText="Retry"
        />
      </section>
    );
  }

  if (loading || !detail) {
    return (
      <section aria-label={meta.label} aria-busy="true" className={PANE_CARD}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="h-9 w-36" />
        </div>
        <Skeleton className="mt-4 min-h-44 w-full flex-1" />
        <div className="mt-4 grid grid-cols-1 gap-6 border-t border-divider pt-4 lg:grid-cols-3">
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
          <Skeleton className="h-44" />
        </div>
      </section>
    );
  }

  const noClosedRepairs =
    numberKey !== 'ai' &&
    (closedRepairsCount !== undefined
      ? closedRepairsCount === 0
      : // Closed repairs can have no part lines, so Parts replaced can't tell by itself
        numberKey !== 'replaced' && detail.sample === 0 && (detail.value === 0 || detail.value === null));

  if (noClosedRepairs) {
    return (
      <section aria-label={meta.label} className={PANE_CARD}>
        <h2 ref={headingRef} tabIndex={-1} className="text-heading text-foreground outline-none">
          No repairs closed in these dates
        </h2>
        <p className="mt-1 text-body text-muted-foreground">
          Pick a longer period, or choose Reset.
        </p>
        {hasFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="mt-4 self-start"
          >
            Reset
          </Button>
        )}
        {/* Spec 0051, AC-27: the last 90 days don't follow the page's dates */}
        {numberKey === 'replaced' && (
          <div className="mt-5">
            <KeepOnHandCard
              rows={detail.keepOnHand ?? []}
              lumpSumRepairs={detail.keepOnHandLumpSumRepairs}
              modelFiltered={model !== null}
            />
          </div>
        )}
      </section>
    );
  }

  const garageFiltered = garageId !== null;
  const categoryFiltered = categoryId !== null;
  const sentence = buildPaneSentence(numberKey, detail.garages, detail.issueTypes, {
    garageFiltered,
    categoryFiltered,
  });
  const comeBackNote = canStillComeBackNote(numberKey, detail.period.to, detail.repeatDays);
  const partsPane = numberKey === 'replaced';
  const lumpSums = partsPane ? lumpSumNote(detail.lumpSumRepairs) : null;
  const drillHref = buildDrillHref(numberKey, detail.period, { garageId, categoryId, model });

  const totalMetric = isTotalNumber(numberKey);
  const legendRanges = formatLegendRanges(detail.period);
  const drawableTrendCount = detail.series.filter((p) => p.value !== null).length;
  const drawablePrevCount = detail.series.filter((p) => p.previous !== null).length;

  const hasClosedSplit =
    numberKey === 'closed' && detail.series.some((p) => p.parts !== null && 'inHouse' in p.parts);
  const hasSpendSplit =
    numberKey === 'spend' && detail.series.some((p) => p.parts !== null && 'parts' in p.parts);

  return (
    <section aria-label={meta.label} className={PANE_CARD}>
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 ref={headingRef} tabIndex={-1} className="text-heading text-foreground outline-none">
              {meta.label}
            </h2>
            {detail.value === null && (
              <span className="text-small font-medium text-muted-foreground">
                {tooFewText(numberKey)}
              </span>
            )}
            {partsPane && detail.value !== null && (
              <span className="text-small font-medium text-muted-strong tabular-nums">
                {partsHeadline(detail.value, detail.sample)}
              </span>
            )}
          </div>
          {sentence && <p className="mt-0.5 text-body text-muted-foreground">{sentence}</p>}
          {lumpSums && <p className="mt-0.5 text-small text-muted-foreground">{lumpSums}</p>}
          {comeBackNote && !partsPane && <p className="mt-0.5 text-small text-muted-foreground">{comeBackNote}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!totalMetric && drawableTrendCount >= 2 && (
            <TrendLegend
              current={legendRanges.current}
              previous={legendRanges.previous}
              showPrevious={drawablePrevCount >= 2}
            />
          )}
          {hasClosedSplit && (
            <ColumnsLegend
              items={[
                { label: 'In house', swatchClass: 'bg-chart-1' },
                { label: 'Outside shop', swatchClass: 'bg-chart-2' },
              ]}
            />
          )}
          {hasSpendSplit && (
            <ColumnsLegend
              items={[
                { label: 'Parts', swatchClass: 'bg-chart-1' },
                { label: 'Labour', swatchClass: 'bg-chart-2' },
                { label: 'Outside shops', swatchClass: 'bg-chart-3' },
              ]}
            />
          )}

          {numberKey === 'ai' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={aiDetailsOpen}
              onClick={() => setAiDetailsOpen((open) => !open)}
            >
              {aiDetailsOpen ? 'Hide details' : 'Details'}
            </Button>
          ) : (
            canViewReports &&
            drillHref && (
              <Button variant="outline" size="sm" asChild>
                <Link to={drillHref}>See these repairs</Link>
              </Button>
            )
          )}
        </div>
      </div>

      <div className="mt-3 flex min-h-44 flex-1 flex-col">
        {totalMetric ? (
          <ColumnsChart
            numberKey={numberKey as 'closed' | 'spend' | 'replaced'}
            bucket={detail.bucket}
            series={detail.series}
          />
        ) : (
          <TrendChart numberKey={numberKey} bucket={detail.bucket} series={detail.series} />
        )}
      </div>

      {/* Parts replaced has only By garage and By truck model here, so both picked leaves nothing */}
      <div className={cn('mt-4 shrink-0 border-t border-divider pt-4', partsPane && garageFiltered && model !== null && 'hidden')}>
        <BreakdownBars
          numberKey={numberKey}
          garages={detail.garages}
          issueTypes={detail.issueTypes}
          trucks={detail.trucks}
          models={detail.models}
          guides={detail.guides}
          garageFiltered={garageFiltered}
          categoryFiltered={categoryFiltered}
          modelFiltered={model !== null}
          onSelectGarage={onSelectGarage}
          onSelectModel={onSelectModel}
        />
      </div>

      {partsPane && (
        <div className="mt-5 shrink-0">
          <PartsLists detail={detail} modelFiltered={model !== null} comeBackNote={comeBackNote} />
        </div>
      )}

      {numberKey === 'ai' && aiDetailsOpen && <AiDetails period={detail.period} />}
    </section>
  );
}
