import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, Plus, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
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
import type { RepairTicket } from '../../../types';
import { useRepairList } from '../hooks/useRepairList';
import { useRepairListFilters } from '../hooks/useRepairListFilters';
import { useReferrals } from '../hooks/useReferrals';
import { ReferralsView } from '../components/referrals/ReferralsView';
import { referralStatusParam, repairsView, type RepairsView } from '../lib/referrals';
import { RepairViewChips } from '../components/RepairViewChips';
import { REPAIR_VIEW_EMPTY, REPAIR_VIEW_TITLES, repairViewContext, viewAllowed, type RepairView } from '../lib/repairViews';
import type { ReferralStatus } from '../../../lib/api/referralsApi';
import { hasActiveFilters, REPAIR_LIST_PAGE_SIZE, repairListParams } from '../lib/repairListFilters';
import { ticketColumns } from '../lib/ticketColumns';
import { headerSort, ticketSortParams } from '../lib/ticketSort';

const OWN_WORK_VIEWS: RepairView[] = ['mine', 'active', 'sentBack', 'done'];

export function RepairListPage() {
  // Spec 0011: ticket.view_all reads every ticket and can filter by mechanic
  const seesAll = useCan('ticket.view_all');
  const seesCosts = useCan('ticket.costs.view');
  const canCreate = useCan('ticket.create');
  // Spec 0029, AC-7: VMMS referrals are a second view of this page, for integration.respond only
  const canRespond = useCan('integration.respond');
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const view = repairsView(searchParams.get('view'), canRespond);
  const referralStatus = referralStatusParam(searchParams.get('referralStatus'));
  // On the Tickets view it loads the waiting ones, for the tab's count
  const referrals = useReferrals(view === 'referrals' ? referralStatus : 'WAITING', canRespond);
  const showView = (next: RepairsView) => setSearchParams(next === 'referrals' ? { view: 'referrals' } : {}, { replace: true });
  const showReferralStatus = (next: ReferralStatus) =>
    setSearchParams(next === 'WAITING' ? { view: 'referrals' } : { view: 'referrals', referralStatus: next }, { replace: true });
  const { filters: urlFilters, page, sort, toggleSort, searchText, setSearchText, setFilters, setPage, clearFilters } = useRepairListFilters(seesAll);
  const { inRoster } = usePermissions();
  // Spec 0027, AC-4: a preset this viewer's sidebar doesn't offer (an old link) reads as none.
  const preset = urlFilters.view && viewAllowed(urlFilters.view, { seesAll, inRoster }) ? urlFilters.view : null;
  const filters = preset === urlFilters.view ? urlFilters : { ...urlFilters, view: null };
  const picker = useGaragePicker();
  // Spec 0046, AC-12: the picked garage narrows every view except the person's own work
  const ownView = !!preset && OWN_WORK_VIEWS.includes(preset);
  const garageId = ownView ? undefined : picker.garageId;
  const list = useRepairList({ ...repairListParams(filters, page), ...ticketSortParams(sort), garageId, withChanged: true });
  const [mechanics, setMechanics] = useState<MechanicOption[]>([]);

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

  const rowActions = (row: RepairTicket): RowAction[] => [
    // QA, Dec 2026: both open the ticket, so the labels say which way (no "Edit" for people who can't)
    { label: 'Open ticket', onSelect: () => open(`/repairs/${row.id}`) },
    { label: 'Open read only', onSelect: () => open(`/repairs/${row.id}?mode=readonly`) },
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
        title={view === 'tickets' && preset ? REPAIR_VIEW_TITLES[preset] : seesAll ? 'Repair tickets' : 'My repairs'}
        context={
          view === 'referrals'
            ? 'Trucks VMMS inspections sent for repair. Open a ticket from each one.'
            : preset
              ? repairViewContext(preset, !ownView && picker.single ? picker.label : null)
              : seesAll
              ? !ownView && picker.single
                ? `Open repair tickets at ${picker.label}.`
                : 'Open repair tickets across every garage.'
              : 'Open repair tickets assigned to you.'
        }
        action={canCreate && view === 'tickets' ? newTicket : undefined}
      />

      {canRespond && (
        <SegmentedControl aria-label="View" value={view} onValueChange={(next) => showView(next as RepairsView)} className="mb-4">
          <SegmentedControlItem value="tickets">Tickets</SegmentedControlItem>
          <SegmentedControlItem value="referrals">
            Referrals
            {referrals.waitingCount !== null && referrals.waitingCount > 0 && (
              <span className="tabular-nums text-caption">{referrals.waitingCount.toLocaleString()}</span>
            )}
          </SegmentedControlItem>
        </SegmentedControl>
      )}

      {view === 'referrals' ? (
        <ReferralsView status={referralStatus} onStatusChange={showReferralStatus} list={referrals} />
      ) : (
        <>
      <NoGarageNotice />
      <RepairViewChips />
      <RepairListFilters
        value={filters}
        searchText={searchText}
        mechanics={seesAll ? mechanics : null}
        onSearchTextChange={setSearchText}
        onChange={setFilters}
        onClear={clearFilters}
      />

      {list.state === 'error' ? (
        <ErrorState
          kind="page"
          title="We couldn’t load repair tickets"
          message={list.errorMessage ?? 'Repair tickets didn’t load.'}
          onRetry={list.retry}
        />
      ) : (
        <DataTable
          columns={ticketColumns({ view: preset, now: list.fetchedAt, seesAll, showGarage: ownView || !picker.single, seesCosts })}
          sort={headerSort(sort, toggleSort)}
          variant="rows"
          rows={list.rows}
          flashIds={list.flashIds}
          getRowId={(row) => row.id}
          state={pastEnd ? 'loading' : list.state}
          label="Open repair tickets"
          onRowClick={(row) => open(`/repairs/${row.id}`)}
          rowActions={rowActions}
          pagination={{ page, pageSize: REPAIR_LIST_PAGE_SIZE, total: list.total, onPageChange: setPage }}
          empty={empty}
        />
      )}
        </>
      )}
    </div>
  );
}
