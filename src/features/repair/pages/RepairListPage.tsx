import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useIsMobile } from '@/hooks/useIsMobile';
import { PageHeader } from '../../../components/layout/PageHeader';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import { lastPage, type RowAction } from '../../../components/shared/data-table/types';
import { ErrorState } from '../../../components/shared/ErrorState';
import { NoGarageNotice } from '../../garages/NoGarageNotice';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { getAvailableMechanics, type MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { Can } from '../../../lib/permissions/Can';
import { useCan, usePermissions } from '../../../lib/permissions/usePermissions';
import { RepairListFilters } from '../components/RepairListFilters';
import { TicketCards } from '../components/list/TicketCards';
import { RowActionDialogs, type RowDialog } from '../components/list/RowActionDialogs';
import { useToast } from '../../../context/toast';
import type { RepairTicket } from '../../../types';
import { useOverdueCount } from '../hooks/useOverdueCount';
import { useRepairList } from '../hooks/useRepairList';
import { useRepairListFilters } from '../hooks/useRepairListFilters';
import { RepairViewSwitcher } from '../components/RepairViewSwitcher';
import { useNavCounts } from '../../../lib/navCounts';
import { useAuthStore } from '../../../store/authStore';
import { repairListRedirect, REPAIR_VIEW_EMPTY, repairViewTabs, viewAllowed, type RepairView } from '../lib/repairViews';
import { hasActiveFilters, REPAIR_LIST_PAGE_SIZE, repairListParams, ticketPageInfo } from '../lib/repairListFilters';
import { mechanicFilterOptions } from '../lib/mechanicFilter';
import { rowMenuItems } from '../lib/rowActions';
import { ticketColumns } from '../lib/ticketColumns';
import { headerSort, isDueFirst, nextTicketSort, shownTicketSort, sortFromValue, sortOptions, sortValue, ticketSortParams } from '../lib/ticketSort';

const OWN_WORK_VIEWS: RepairView[] = ['mine', 'active', 'sentBack', 'done'];

/** Ticket list QA (Dec 2026): the list reads as one sub page (`repairListRedirect`). */
export function RepairListPage() {
  const seesAll = useCan('ticket.view_all');
  const canRespond = useCan('integration.respond');
  const { inRoster } = usePermissions();
  const { search } = useLocation();
  const redirect = repairListRedirect(search, { seesAll, inRoster, canRespond });
  return redirect ? <Navigate to={redirect} replace /> : <RepairList />;
}

function RepairList() {
  // Spec 0011: ticket.view_all reads every ticket and can filter by mechanic
  const seesAll = useCan('ticket.view_all');
  const seesCosts = useCan('ticket.costs.view');
  const canCreate = useCan('ticket.create');
  const approvesHolds = useCan('ticket.hold.approve');
  const verifies = useCan('ticket.verify');
  const overrides = useCan('ticket.status.override');
  const { showToast } = useToast();
  const [rowDialog, setRowDialog] = useState<RowDialog | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { filters: urlFilters, page, sort, setSort, toggleSort, searchText, setSearchText, setFilters, setPage, clearFilters } = useRepairListFilters(seesAll);
  const { inRoster } = usePermissions();
  // Spec 0027, AC-4: a preset this viewer's sidebar doesn't offer (an old link) reads as none.
  const preset = urlFilters.view && viewAllowed(urlFilters.view, { seesAll, inRoster }) ? urlFilters.view : null;
  const filters = preset === urlFilters.view ? urlFilters : { ...urlFilters, view: null };
  const picker = useGaragePicker();
  // Spec 0046, AC-12: the picked garage narrows every view except the person's own work
  const ownView = !!preset && OWN_WORK_VIEWS.includes(preset);
  const garageId = ownView ? undefined : picker.garageId;
  // List board r1: the view switcher's counts are the sidebar's (`/vrms/nav/counts`, one shared read)
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const counts = useNavCounts(userId, picker.garageId);
  const viewTabs = repairViewTabs({ seesAll, inRoster, verifies });
  const params = { ...repairListParams(filters, page), ...ticketSortParams(sort), garageId, withChanged: true };
  const list = useRepairList(params);
  // The server's own order (no sort in the address) is Due first in most views: the Due header shows it
  const shownSort = shownTicketSort(preset, filters.status, sort);
  const isMobile = useIsMobile();
  // Only the desktop's Overdue button shows the count
  const overdueCount = useOverdueCount(params, isMobile ? 0 : list.fetchedAt);
  const [mechanics, setMechanics] = useState<MechanicOption[]>([]);
  // Spec 0040: the Mechanic filter lists the picked garage's mechanics first; with none picked, one list
  const filterGarage = picker.single ? { id: picker.garageId ?? picker.garages[0]?.id, name: picker.label } : undefined;

  useEffect(() => {
    let cancelled = false;
    if (seesAll) {
      getAvailableMechanics()
        .then((list) => {
          if (!cancelled) setMechanics(list);
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, [seesAll]);

  // A page past the last one (tickets closed since the link was made) moves to the last page (AC-8).
  const last = lastPage(list.total, REPAIR_LIST_PAGE_SIZE);
  const pastEnd = list.state === 'ready' && page > last;
  useEffect(() => {
    if (pastEnd) setPage(last);
  }, [pastEnd, last, setPage]);

  // The detail page's back link returns to this exact view.
  const open = (path: string) => navigate(path, { state: { from: location.pathname + location.search } });

  const copyId = (row: RepairTicket) => {
    const failed = () => showToast('Couldn’t copy the ticket ID.', 'error');
    // The clipboard exists only on https or localhost; elsewhere `navigator.clipboard` is undefined.
    if (!navigator.clipboard?.writeText) return failed();
    navigator.clipboard.writeText(row.repairNumber).then(() => showToast(`${row.repairNumber} copied`, 'success'), failed);
  };

  // Ticket list QA (Dec 2026): Open ticket first, then what the row's ticket allows, from its own flags.
  // Without ticket.view_all the list holds only the viewer's own tickets.
  const rowActions = (row: RepairTicket): RowAction[] => [
    { label: 'Open ticket', onSelect: () => open(`/repairs/${row.id}`) },
    ...rowMenuItems(row, { approver: approvesHolds, assignedToMe: !seesAll, overrides }).map(({ kind, label, destructive }) => ({
      label,
      destructive,
      onSelect: kind === 'copyId' ? () => copyId(row) : () => setRowDialog({ kind, ticket: row }),
    })),
  ];

  const newTicket = (
    <Can I="ticket.create">
      <Button asChild>
        <Link to="/repairs/new">
          <Plus aria-hidden="true" />
          New repair ticket
        </Link>
      </Button>
    </Can>
  );

  const pagination = {
    page,
    pageSize: REPAIR_LIST_PAGE_SIZE,
    total: list.total,
    onPageChange: setPage,
    hideWhenSingle: true,
    pageInfo: (current: number, last: number) => ticketPageInfo(list.total, current, last),
  };

  const empty = hasActiveFilters(filters)
    ? {
        title: 'No tickets match these filters',
        description: 'Try another search, or clear the filters.',
        icon: SearchX,
        action: (
          <Button variant="outline" onClick={clearFilters}>
            Clear filters
          </Button>
        ),
      }
    : preset
      ? { ...REPAIR_VIEW_EMPTY[preset], icon: ClipboardList, action: preset === 'open' ? newTicket : undefined }
      : seesAll
        ? { title: 'No open repair tickets', description: 'New tickets show up here.', icon: ClipboardList, action: newTicket }
        : {
            title: 'No repair tickets assigned to you',
            description: 'Tickets an admin assigns to you show up here.',
            icon: ClipboardList,
          };

  return (
    <div>
      <PageHeader
        title={seesAll ? 'Repair tickets' : 'My repairs'}
        help="repairs"
        action={canCreate ? newTicket : undefined}
      />

      <NoGarageNotice />
      <RepairViewSwitcher tabs={viewTabs} value={preset} counts={counts} onChange={(view) => setFilters({ view })} />
      {isMobile && !seesAll ? (
        // List board r2, phone B: a mechanic's list is short, so it has no search or filters. A link can still set some
        hasActiveFilters(filters) && (
          <div className="mb-4 flex items-center justify-between gap-3 text-body text-muted-strong">
            Showing some of your tickets
            <Button variant="outline" size="touch" onClick={clearFilters}>
              Show all
            </Button>
          </div>
        )
      ) : (
        <RepairListFilters
          value={filters}
          searchText={searchText}
          mechanics={seesAll ? mechanicFilterOptions(mechanics, filterGarage) : null}
          sort={{ value: sortValue(preset, filters.status, sort), options: sortOptions(preset, filters.status, sort) }}
          onSortChange={(value) => setSort(sortFromValue(value))}
          overdueCount={overdueCount}
          onSearchTextChange={setSearchText}
          onChange={setFilters}
          onClear={clearFilters}
        />
      )}

      {list.state === 'error' ? (
        <ErrorState
          kind="page"
          title="We couldn’t load repair tickets"
          message={list.errorMessage ?? 'Repair tickets didn’t load.'}
          onRetry={list.retry}
        />
      ) : isMobile ? (
        <TicketCards
          state={pastEnd ? 'loading' : list.state}
          rows={list.rows}
          now={list.fetchedAt}
          grouped={!seesAll || isDueFirst(preset, filters.status, sort)}
          showMechanic={seesAll}
          from={location.pathname + location.search}
          flashIds={list.flashIds}
          empty={empty}
          pagination={pagination}
        />
      ) : (
        <DataTable
          columns={ticketColumns({ view: preset, now: list.fetchedAt, seesAll, showGarage: ownView || !picker.single, seesCosts })}
          sort={headerSort(shownSort, (key) => (sort ? toggleSort(key) : setSort(nextTicketSort(shownSort, key))))}
          rows={list.rows}
          compact
          flashIds={list.flashIds}
          getRowId={(row) => row.id}
          state={pastEnd ? 'loading' : list.state}
          label="Open repair tickets"
          onRowClick={(row) => open(`/repairs/${row.id}`)}
          rowActions={rowActions}
          pagination={pagination}
          empty={empty}
        />
      )}

      <RowActionDialogs dialog={rowDialog} approver={approvesHolds} onClose={() => setRowDialog(null)} onSaved={list.refresh} />
    </div>
  );
}
