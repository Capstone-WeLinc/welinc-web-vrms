import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Archive, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PageHeader } from '../../../components/layout/PageHeader';
import { BadgePill } from '../../../components/shared/BadgePill';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import { lastPage, type Column, type RowAction } from '../../../components/shared/data-table/types';
import { ErrorState } from '../../../components/shared/ErrorState';
import { PlateText } from '../../../components/shared/PlateText';
import { RemovableChips } from '../../../components/shared/RemovableChips';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { resolveRange } from '../../../components/shared/date-range/dateRange';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { formatClockTime, formatDuration, formatMonthHeading, formatPeso, formatShortDate, monthKey } from '../../../lib/utils/format';
import { useCan } from '../../../lib/permissions/usePermissions';
import type { RepairHistoryRow } from '../../../types';
import { CLOSED_BY_LABEL, closedBy } from '../lib/closedBy';
import { MechanicCell } from '../components/list/TicketCells';
import { HistoryFilters } from '../components/HistoryFilters';
import { HistorySummary } from '../components/HistorySummary';
import { TruckHistoryLink } from '../components/truck-history/TruckHistoryLink';
import { useHistoryTotals } from '../hooks/useHistoryTotals';
import { useRepairHistory } from '../hooks/useRepairHistory';
import { stripSystems } from '../lib/issueRow';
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
  historyPageInfo,
  type HistoryFilterValues,
} from '../lib/historyFilters';

const DASH = <span className="text-muted-foreground">—</span>;

/** The repair list's Truck cell: plate, model, the ticket ID below, and the lock for whoever can change it. */
function TruckCell({ row, plateOpensHistory, showLock }: { row: RepairHistoryRow; plateOpensHistory: boolean; showLock: boolean }) {
  return (
    <span className="md:max-w-52 flex min-w-0 flex-col items-start gap-0.5">
      <span className="flex max-w-full min-w-0 items-baseline gap-2">
        {/* Spec 0036, AC-8 and AC-12: the plate opens the truck history, for ticket.view_all only.
            Above the phone card's stretched button, so the plate takes its own tap. */}
        {plateOpensHistory ? (
          <TruckHistoryLink vehicleId={row.vehicleId} plate={row.vehiclePlate} className="relative z-10">
            <PlateText plate={row.vehiclePlate} className="text-primary" />
          </TruckHistoryLink>
        ) : (
          <PlateText plate={row.vehiclePlate} />
        )}
        {row.vehicleModel && <span className="truncate text-body font-normal text-foreground">{row.vehicleModel}</span>}
      </span>
      <RepairNumber row={row} showLock={showLock} />
    </span>
  );
}

function RepairNumber({ row, showLock }: { row: RepairHistoryRow; showLock: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span translate="no" className="font-mono text-caption font-normal text-muted-foreground">
        {row.repairNumber}
      </span>
      {/* Spec 0004, AC-31: the lock state shows only to people who can change a finished ticket */}
      {!showLock ? null : row.isUnlocked ? (
        <BadgePill className="bg-highlight/25 text-highlight-foreground">Unlocked</BadgePill>
      ) : (
        <Lock role="img" aria-label="Locked" className="size-3.5 text-muted-foreground" />
      )}
    </span>
  );
}

/** What was wrong, with a cancelled ticket's reason on the line under it. */
function IssueCell({ row }: { row: RepairHistoryRow }) {
  const issue = row.issueDescription ? stripSystems(row.issueDescription) : '';
  const reason = row.status === 'CANCELLED' ? row.cancellationReason : null;
  if (!issue && !reason) return DASH;
  return (
    <span className="flex min-w-0 flex-col gap-0.5 md:min-w-44">
      {issue && (
        <span title={issue} className="line-clamp-2 font-medium text-foreground">
          {issue}
        </span>
      )}
      {reason && (
        <span title={reason} className="line-clamp-2 text-caption text-muted-foreground">
          {reason}
        </span>
      )}
    </span>
  );
}

/** Spec 0046, AC-12: the top bar's garage narrows the request; null stays null (an unfinished range). */
function withGarage<T extends object>(params: T | null, garageId: string | undefined) {
  return params && garageId ? { ...params, garageId } : params;
}

type HistoryColumnOptions = { showCosts: boolean; readsAll: boolean; showGarage: boolean; showLock: boolean };

/** List board r1, Repair history A: the repair list's columns in the same order, then what the repair came to. */
function historyColumns({ showCosts, readsAll, showGarage, showLock }: HistoryColumnOptions): Column<RepairHistoryRow>[] {
  const columns: (Column<RepairHistoryRow> | false)[] = [
    // On a phone card the title is the card's button, so the plate is plain text there
    {
      id: 'truck',
      header: 'Truck',
      mobile: 'title',
      cell: (row) => <TruckCell row={row} plateOpensHistory={readsAll} showLock={showLock} />,
      mobileCell: (row) => <TruckCell row={row} plateOpensHistory={false} showLock={showLock} />,
    },
    { id: 'issue', header: 'Issue', mobile: 'subtitle', className: 'w-full', cell: (row) => <IssueCell row={row} /> },
    { id: 'outcome', header: 'Outcome', mobile: 'badge', cell: (row) => <StatusBadge status={row.status} /> },
    // A mechanic's own history says nothing new here
    readsAll && { id: 'mechanic', header: 'Mechanic', cell: (row) => ((row.mechanics ?? []).length > 0 ? <MechanicCell ticket={row} /> : DASH) },
    {
      id: 'took',
      header: 'Took',
      cell: (row) => (
        <span className="whitespace-nowrap tabular-nums">
          {row.status === 'CLOSED' && row.closedAt ? formatDuration(row.createdAt, row.closedAt) : '—'}
        </span>
      ),
    },
    // Spec 0046, AC-14: with one garage picked the column would repeat it on every row
    showGarage && { id: 'garage', header: 'Garage', cell: (row) => row.garageLocation ?? '—' },
    showCosts && {
      id: 'cost',
      header: 'Cost',
      align: 'end',
      cell: (row) => (row.totalCost == null ? '—' : <span className="font-mono text-small">{formatPeso(row.totalCost)}</span>),
    },
    {
      id: 'closed',
      header: 'Closed',
      className: CLOSED_COLUMN_CLASS,
      cell: (row) => <ClosedCell row={row} />,
      // No hover on a phone, so who closed it is written out
      mobileCell: (row) => (
        <span className="flex flex-col items-start gap-0.5">
          <ClosedAt closedAt={row.closedAt} />
          <ClosedByNote row={row} />
        </span>
      ),
    },
  ];
  return columns.filter((column): column is Column<RepairHistoryRow> => column !== false);
}

/** The date over the time, at a fixed width so neither ever clips. */
function ClosedAt({ closedAt }: { closedAt: string | null }) {
  if (!closedAt) return DASH;
  return (
    <time dateTime={closedAt} className="flex flex-col whitespace-nowrap tabular-nums">
      <span>{formatShortDate(closedAt)}</span>
      <span className="text-caption text-muted-foreground">{formatClockTime(closedAt)}</span>
    </time>
  );
}

/** Feature 23 and spec 0033, AC-5: who verified or closed it, on hover and focus. */
function ClosedCell({ row }: { row: RepairHistoryRow }) {
  const note = closedByText(row);
  if (!note) return <ClosedAt closedAt={row.closedAt} />;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="inline-block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ClosedAt closedAt={row.closedAt} />
          <span className="sr-only">, {note}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{note}</TooltipContent>
    </Tooltip>
  );
}

function closedByText(row: RepairHistoryRow) {
  const closer = closedBy(row);
  if (!closer) return null;
  return closer.kind === 'none' ? CLOSED_BY_LABEL.none : `${CLOSED_BY_LABEL[closer.kind]} ${closer.name}`;
}

function ClosedByNote({ row }: { row: RepairHistoryRow }) {
  const note = closedByText(row);
  return note ? <span className="line-clamp-3 text-caption wrap-anywhere text-muted-foreground">{note}</span> : null;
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
  const params = withGarage(withMine(historyParams(filters, search, range, page), mine), picker.garageId);
  const history = useRepairHistory(params);
  // Another garage has its own pages: back to the first (set while rendering, so no empty page flashes)
  const [pageGarage, setPageGarage] = useState(picker.garageId);
  if (pageGarage !== picker.garageId) {
    setPageGarage(picker.garageId);
    setPage(1);
  }
  // A page past the last one (fewer repairs than before) moves to the last page, as the repair list does
  const last = lastPage(history.total, HISTORY_PAGE_SIZE);
  const pastEnd = history.state === 'ready' && page > last;
  useEffect(() => {
    if (pastEnd) setPage(last);
  }, [pastEnd, last]);
  const totals = useHistoryTotals(params, history);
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
      <PageHeader title="Repair history" help="history" context={mine ? 'Your finished repairs, closed and cancelled.' : 'Finished repairs, closed and cancelled.'} />

      <NoGarageNotice />
      <div className="mb-4 flex flex-col gap-4">
        <HistorySummary
          summary={totals.summary}
          failed={totals.failed}
          showSpend={seesCosts}
          outcome={filters.outcome}
          onOutcomeChange={(outcome) => changeFilters({ ...filters, outcome })}
        />
        <HistoryFilters
          value={filters}
          verifiers={history.verifiers}
          rangeError={range.status === 'invalid' ? range.error : undefined}
          onChange={changeFilters}
        />
      </div>
      <RemovableChips className="mb-4" chips={mine ? [{ id: 'mine', label: MINE_CHIP_LABEL, onRemove: dropMine }] : []} />

      {history.state === 'error' ? (
        <ErrorState
          kind="page"
          title="We couldn’t load repair history"
          message={history.errorMessage ?? 'Repair history didn’t load.'}
          onRetry={history.retry}
        />
      ) : (
          <DataTable
            columns={historyColumns({ showCosts: seesCosts, readsAll, showGarage: !picker.single, showLock })}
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
            pagination={{
            page,
            pageSize: HISTORY_PAGE_SIZE,
            total: history.total,
            onPageChange: setPage,
            hideWhenSingle: true,
            pageInfo: (current, last) => historyPageInfo(filters.outcome, history.total, current, last),
          }}
            empty={
              filtered
                ? {
                    title: 'No repairs match these filters',
                    description: 'Try a wider date range, another outcome card or another verifier.',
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
      )}
    </div>
  );
}
