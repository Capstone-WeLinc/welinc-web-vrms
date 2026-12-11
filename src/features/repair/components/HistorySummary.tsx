import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { KpiCard } from '../../../components/shared/KpiCard';
import { formatPesoCompact } from '../../../lib/utils/format';
import type { RepairHistorySummary } from '../../../types';
import { outcomeAfterTile, tileSelected, type HistoryTile, type Outcome } from '../lib/historyFilters';

interface HistorySummaryProps {
  /** Null while loading. */
  summary: RepairHistorySummary | null;
  /** Admins see Total spend; mechanics never get it from the API. */
  showSpend: boolean;
  /** The outcome filtering the list; the matching card shows pressed. */
  outcome: Outcome;
  /** Pressing a card filters the list to that outcome, or back to all when pressed again. */
  onOutcomeChange: (outcome: Outcome) => void;
}

// Totals cover every row that matches the filters, not just the page on screen.
export function HistorySummary({ summary, showSpend, outcome, onOutcomeChange }: HistorySummaryProps) {
  const tile = (id: HistoryTile) => ({ selected: tileSelected(id, outcome), onSelect: () => onOutcomeChange(outcomeAfterTile(id, outcome)) });
  const count = showSpend ? 4 : 3;
  const grid = cn('grid grid-cols-2 gap-4', showSpend ? 'lg:grid-cols-4' : 'lg:grid-cols-3');

  if (!summary) {
    return (
      <div className={grid} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <Card key={index} className="gap-3 p-5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-16" />
          </Card>
        ))}
      </div>
    );
  }

  // On phones a peso total can't fit a half width tile, so Finished and Total spend take
  // the full row with Closed and Cancelled paired between them. Mechanics (three
  // tiles) keep that shape until the row of three fits at 1024px.
  return (
    <section aria-label="Totals for these filters" className={grid}>
      <div className={cn('col-span-2 *:h-full', showSpend ? 'sm:col-span-1' : 'lg:col-span-1')}>
        <KpiCard caption="Finished" value={summary.finished.toLocaleString('en-US')} {...tile('finished')} />
      </div>
      <KpiCard caption="Closed" value={summary.closed.toLocaleString('en-US')} {...tile('closed')} />
      <KpiCard caption="Cancelled" value={summary.cancelled.toLocaleString('en-US')} {...tile('cancelled')} />
      {showSpend && summary.spend !== null && (
        <div className="col-span-2 *:h-full sm:col-span-1">
          <KpiCard caption="Total spend" value={formatPesoCompact(summary.spend)} />
        </div>
      )}
    </section>
  );
}
