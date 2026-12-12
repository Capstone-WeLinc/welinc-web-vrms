import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { KpiCard } from '../../../components/shared/KpiCard';
import { formatPesoCompact } from '../../../lib/utils/format';
import type { RepairHistorySummary } from '../../../types';
import { cancelledShare, outcomeAfterTile, tileSelected, type HistoryTile, type Outcome } from '../lib/historyFilters';

interface HistorySummaryProps {
  /** The totals for the filters whatever the outcome; null until they load, or when they can't. */
  summary: RepairHistorySummary | null;
  /** The totals didn't load: the cards still filter, with no number. */
  failed?: boolean;
  /** Admins see Total spend; mechanics never get it from the API. */
  showSpend: boolean;
  /** The outcome filtering the list; the matching card shows pressed. */
  outcome: Outcome;
  /** Pressing a card filters the list to that outcome, or back to all when pressed again. */
  onOutcomeChange: (outcome: Outcome) => void;
}

/**
 * The outcome filter and the totals in one (list board r1, Repair history A): Finished, Closed and
 * Cancelled filter the list, Total spend is a plain number. The cards stay mounted while the
 * numbers load, so a pressed card keeps the keyboard focus.
 */
export function HistorySummary({ summary, failed = false, showSpend, outcome, onOutcomeChange }: HistorySummaryProps) {
  const number = (value: number | undefined) =>
    value !== undefined ? value.toLocaleString('en-US') : failed ? '—' : <Skeleton className="my-1 h-7 w-16" />;
  const tile = (id: HistoryTile, context: string) => ({
    selected: tileSelected(id, outcome),
    onSelect: () => onOutcomeChange(outcomeAfterTile(id, outcome)),
    context: id !== 'finished' && tileSelected(id, outcome) ? 'Click again to show all' : context,
  });

  // On phones a peso total can't fit a half width tile, so Finished and Total spend take
  // the full row with Closed and Cancelled paired between them. Mechanics (three
  // tiles) keep that shape until the row of three fits at 1024px.
  return (
    <section aria-label="Totals for these filters" className={cn('grid grid-cols-2 gap-3.5', showSpend ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
      <div className={cn('col-span-2 *:h-full', showSpend ? 'sm:col-span-1' : 'lg:col-span-1')}>
        <KpiCard caption="Finished" value={number(summary?.finished)} {...tile('finished', 'All outcomes')} />
      </div>
      <KpiCard caption="Closed" value={number(summary?.closed)} {...tile('closed', 'Repaired and checked')} />
      <KpiCard caption="Cancelled" value={number(summary?.cancelled)} {...tile('cancelled', cancelledShare(summary) ?? 'Not repaired')} />
      {showSpend && (
        <div className="col-span-2 *:h-full sm:col-span-1">
          <KpiCard
            caption="Total spend"
            value={summary ? (summary.spend === null ? '—' : formatPesoCompact(summary.spend)) : number(undefined)}
            context="Closed repairs, these filters"
          />
        </div>
      )}
    </section>
  );
}
