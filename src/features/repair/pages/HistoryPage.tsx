import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PageHeader } from '../../../components/layout/PageHeader';
import { BadgePill } from '../../../components/shared/BadgePill';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { ErrorState } from '../../../components/shared/ErrorState';
import { RemovableChips } from '../../../components/shared/RemovableChips';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { resolveRange } from '../../../components/shared/date-range/dateRange';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { formatDuration, formatMonthHeading, formatPeso, formatShortDate, monthKey } from '../../../lib/utils/format';
import { useCan } from '../../../lib/permissions/usePermissions';
import type { RepairHistoryRow } from '../../../types';
import { CLOSED_BY_LABEL, closedBy } from '../lib/closedBy';
import { HistoryFilters } from '../components/HistoryFilters';
import { HistorySummary } from '../components/HistorySummary';
import { TruckHistoryLink } from '../components/truck-history/TruckHistoryLink';
import { useRepairHistory } from '../hooks/useRepairHistory';
import { LOCK_STATE_KEYS } from '../lib/ticketEdits';
import {
  CLOSED_COLUMN_CLASS,
  DEFAULT_HISTORY_FILTERS,
  HISTORY_PAGE_SIZE,
  hasActiveFilters,
  historyParams,
  MINE_CHIP_LABEL,
  MINE_PARAM,
  readMine,
  withMine,
  type HistoryFilterValues,
} from '../lib/historyFilters';

function RepairNumberCell({ row, showLock }: { row: RepairHistoryRow; showLock: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-medium md:flex-nowrap md:whitespace-nowrap">
      {/* Beside the outcome badge on a 375px card the number wraps once, at a hyphen. */}
      <span className="text-body">{row.repairNumber}</span>
      {/* Spec 0004, AC-31: the lock state shows only to people who can change a finished ticket */}
      {!showLock ? null : row.isUnlocked ? (
        <BadgePill className="bg-highlight/25 text-highlight-foreground">Unlocked</BadgePill>
      ) : (
        <Lock role="img" aria-label="Locked" className="size-4 text-muted-foreground" />
      )}
    </span>
  );
}

function OutcomeCell({ row }: { row: RepairHistoryRow }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <StatusBadge status={row.status} />
      {row.status === 'CANCELLED' && row.cancellationReason && (
        <Tooltip>
          <TooltipTrigger asChild>
            {/* Focusable so keyboard users can read the full reason too. */}
            <span tabIndex={0} className="block max-w-20 truncate rounded-md text-caption text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring md:max-w-48">
              {row.cancellationReason}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">{row.cancellationReason}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}

/** Spec 0046, AC-12: the top bar's garage narrows the request; null stays null (an unfinished range). */
function withGarage<T extends object>(params: T | null, garageId: string | undefined) {
  return params && garageId ? { ...params, garageId } : params;
}

function historyColumns(showCosts: boolean, plateOpensHistory: boolean, showGarage: boolean, showLock: boolean): Column<RepairHistoryRow>[] {
  const columns: (Column<RepairHistoryRow> | false)[] = [
    { id: 'repair', header: 'Repair #', mobile: 'title', cell: (row) => <RepairNumberCell row={row} showLock={showLock} /> },
    {
      id: 'vehicle',
      header: 'Vehicle',
      mobile: 'subtitle',
      // Spec 0036, AC-8 and AC-12: the plate opens the truck history, for ticket.view_all only
      cell: (row) =>
        plateOpensHistory ? (
          <TruckHistoryLink vehicleId={row.vehicleId} plate={row.vehiclePlate} />
        ) : (
          <span className="whitespace-nowrap">{row.vehiclePlate}</span>
        ),
    },
    { id: 'outcome', header: 'Outcome', mobile: 'badge', cell: (row) => <OutcomeCell row={row} /> },
    {
      id: 'duration',
      header: 'Duration',
      cell: (row) => (
        <span className="whitespace-nowrap">
          {row.status === 'CLOSED' && row.closedAt ? formatDuration(row.createdAt, row.closedAt) : '—'}
        </span>
      ),
    },
    // Spec 0046, AC-14: with one garage picked the column would repeat it on every row
    showGarage && { id: 'garage', header: 'Garage', cell: (row) => row.garageLocation ?? '—' },
  ];
  if (showCosts) {
    columns.push({
      id: 'cost',
      header: 'Cost',
      align: 'end',
      cell: (row) => (row.totalCost == null ? '—' : <span className="font-mono text-small">{formatPeso(row.totalCost)}</span>),
    });
  }
  columns.push({
    id: 'closed',
    header: 'Closed',
    className: CLOSED_COLUMN_CLASS,
    cell: (row) =>
      row.closedAt ? (
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <time dateTime={row.closedAt} className="whitespace-nowrap">
            {formatShortDate(row.closedAt)}
          </time>
          {/* Feature 23: who verified it, under the date so the table stays within its card. Spec 0033,
              AC-5: an override close names the Admin instead, and a close with neither says so. */}
          <ClosedByNote row={row} />
        </div>
      ) : (
        '—'
      ),
  });
  return columns.filter((column): column is Column<RepairHistoryRow> => column !== false);
}

function ClosedByNote({ row }: { row: RepairHistoryRow }) {
  const closer = closedBy(row);
  if (!closer) return null;
  if (closer.kind === 'none') return <span className="text-caption text-muted-foreground">{CLOSED_BY_LABEL.none}</span>;
  const [short, full] =
    closer.kind === 'override' ? [`override by ${closer.name}`, `Closed by override by ${closer.name}`] : [`by ${closer.name}`, `Verified by ${closer.name}`];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* A card's field is half its width, so the name wraps (three lines at most); the table caps it to one line to keep its width. Focusable so a keyboard can read it too. */}
        <span
          tabIndex={0}
          className="line-clamp-3 max-w-full rounded-md text-caption wrap-anywhere text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring md:line-clamp-none md:max-w-24 md:truncate"
        >
          {short}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{full}</TooltipContent>
    </Tooltip>
  );
}

export function HistoryPage() {
  const seesCosts = useCan('ticket.costs.view');
  const readsAll = useCan('ticket.view_all');
  // A finished ticket's only edits are unlock and then costs, so Edit shows with unlock
  const canReopen = useCan('ticket.unlock');
  const showLock = useCan(...LOCK_STATE_KEYS);
  const navigate = useNavigate();
  const [filters, setFilters] = useState<HistoryFilterValues>(DEFAULT_HISTORY_FILTERS);
  const [page, setPage] = useState(1);
  const picker = useGaragePicker();
  const search = useDebouncedValue(filters.search);

  const range = resolveRange(filters.range);
  const [searchParams, setSearchParams] = useSearchParams();
  const mine = readMine(searchParams);
  const history = useRepairHistory(withGarage(withMine(historyParams(filters, search, range, page), mine), picker.garageId));
  const dropMine = () => {
    const next = new URLSearchParams(searchParams);
    next.delete(MINE_PARAM);
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const changeFilters = (next: HistoryFilterValues) => {
    setFilters(next);
    setPage(1);
  };

  const rowActions = (row: RepairHistoryRow): RowAction[] => [
    { label: 'View details', onSelect: () => navigate(`/repairs/${row.id}?mode=readonly`) },
    ...(canReopen ? [{ label: 'Edit ticket', onSelect: () => navigate(`/repairs/${row.id}`) }] : []),
  ];

  const filtered = hasActiveFilters(filters) || mine;

  return (
    <div>
      <PageHeader title="Repair history" context={mine ? 'Your finished repairs, closed and cancelled.' : 'Finished repairs, closed and cancelled.'} />

      <NoGarageNotice />
      <HistoryFilters
        value={filters}
        verifiers={history.verifiers}
        rangeError={range.status === 'invalid' ? range.error : undefined}
        onChange={changeFilters}
      />
      <RemovableChips className="mb-4" chips={mine ? [{ id: 'mine', label: MINE_CHIP_LABEL, onRemove: dropMine }] : []} />

      {history.state === 'error' ? (
        <ErrorState
          kind="page"
          title="We couldn’t load repair history"
          message={history.errorMessage ?? 'Repair history didn’t load.'}
          onRetry={history.retry}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <HistorySummary
            summary={history.state === 'ready' ? history.summary : null}
            showSpend={seesCosts}
            outcome={filters.outcome}
            onOutcomeChange={(outcome) => changeFilters({ ...filters, outcome })}
          />
          <DataTable
            columns={historyColumns(seesCosts, readsAll, !picker.single, showLock)}
            rows={history.rows}
            getRowId={(row) => row.id}
            state={history.state}
            label="Closed repairs"
            groupBy={(row) =>
              row.closedAt
                ? { key: monthKey(row.closedAt), label: formatMonthHeading(row.closedAt) }
                : { key: 'none', label: 'No close date' }
            }
            onRowClick={(row) => navigate(`/repairs/${row.id}?mode=readonly`)}
            rowActions={rowActions}
            pagination={{ page, pageSize: HISTORY_PAGE_SIZE, total: history.total, onPageChange: setPage }}
            empty={
              filtered
                ? {
                    title: 'No repairs match these filters',
                    description: 'Try a wider date range, or another outcome or verifier.',
                    icon: Archive,
                    action: (
                      <Button
                        variant="outline"
                        onClick={() => {
                          changeFilters(DEFAULT_HISTORY_FILTERS);
                          if (mine) dropMine();
                        }}
                      >
                        Clear filters
                      </Button>
                    ),
                  }
                : {
                    title: 'No closed repairs yet',
                    description: 'Closed and cancelled repairs show up here.',
                    icon: Archive,
                  }
            }
          />
        </div>
      )}
    </div>
  );
}
