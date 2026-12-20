import { useMemo, useRef, useState } from 'react';
import { Truck } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { PlateText } from '../../../components/shared/PlateText';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { statusLabel } from '../../../components/shared/statusLabels';
import { getManagedVehicles, type ManagedVehicle } from '../../../lib/api/vehiclesApi';
import { formatDateTime, formatRelativeTime } from '../../../lib/utils/format';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { TruckHistoryDialog } from '../../repair/components/truck-history/TruckHistoryDialog';
import { inSlot, useSettingsSlots } from '../hooks/useSettingsSlots';
import { chipCounts, filterVehicles, lastSynced, makeAndModel, pageRange, readStatusChip, STATUS_CHIPS, type StatusChip } from '../lib/vehicleStatus';
import { FindInput } from './FindInput';
import { SettingsTable } from './SettingsTable';

const PAGE_SIZE = 25;
const NONE = <span className="text-muted-foreground">—</span>;

const fetchVehicles = () => getManagedVehicles();

/** Stays its own link in a row that opens the truck's history. */
function TicketLink({ ticket }: { ticket: NonNullable<ManagedVehicle['openTicket']> }) {
  return (
    <Link
      to={`/repairs/${ticket.id}`}
      onClick={(event) => event.stopPropagation()}
      className="relative rounded-sm font-mono text-small font-medium whitespace-nowrap text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring max-md:-my-2.5 max-md:py-2.5"
    >
      {ticket.repairNumber}
    </Link>
  );
}

/**
 * Spec 0016, AC-21, read only since spec 0029 (AC-4): VMMS owns the trucks and VRMS keeps a copy,
 * so this list shows them with no edits. Status chips (kept in ?status=) and the search narrow it;
 * a row opens its History, now fed by the fleet sync.
 */
export function VehiclesSection() {
  const vehicles = useLoad('vehicles', fetchVehicles, 'Vehicles didn’t load.');
  const slots = useSettingsSlots();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const chip = readStatusChip(searchParams.get('status'));
  const [history, setHistory] = useState<{ vehicle: ManagedVehicle; key: number } | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  // The row menu trigger of the truck whose history is open, so focus goes back to it
  const menuTrigger = useRef<HTMLElement | null>(null);
  const rows = useMemo(() => vehicles.data ?? [], [vehicles.data]);
  const needle = query.trim().toLowerCase();
  const matching = useMemo(() => filterVehicles(rows, chip, needle), [rows, chip, needle]);
  const counts = useMemo(() => chipCounts(rows, needle), [rows, needle]);
  const synced = useMemo(() => lastSynced(rows), [rows]);
  const filtered = needle !== '' || chip !== 'ALL';

  // All drops the param; a new chip goes back to page 1
  const changeChip = (next: StatusChip) => {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (next === 'ALL') params.delete('status');
        else params.set('status', next);
        return params;
      },
      { replace: true },
    );
    setPage(1);
  };
  const lastPage = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);
  const shown = matching.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const openHistory = (vehicle: ManagedVehicle) => {
    menuTrigger.current = document.querySelector<HTMLElement>(`[data-row-actions="${vehicle.id}"]`);
    setHistory({ vehicle, key: Date.now() });
    setHistoryOpen(true);
  };

  const rowActions = (vehicle: ManagedVehicle): RowAction[] => [
    { label: 'History', onSelect: () => openHistory(vehicle) },
    ...(vehicle.openTicket ? [{ label: `Open ${vehicle.openTicket.repairNumber}`, href: `/repairs/${vehicle.openTicket.id}` }] : []),
  ];

  const columns = useMemo<Column<ManagedVehicle>[]>(
    () => [
      {
        id: 'truck',
        header: 'Truck',
        mobile: 'title',
        cell: (v) => (
          <span className="flex flex-wrap items-baseline gap-x-2.5">
            <PlateText plate={v.plateNumber} />
            <span className="text-small font-normal text-muted-foreground">{makeAndModel(v)}</span>
          </span>
        ),
        // On its own line, so it clears the status and the menu
        mobileCell: (v) => (
          <span className="flex min-h-11 flex-col justify-center">
            <PlateText plate={v.plateNumber} className="text-body" />
            <span className="text-small font-normal text-muted-foreground">{makeAndModel(v)}</span>
          </span>
        ),
      },
      { id: 'size', header: 'Size', className: 'whitespace-nowrap', cell: (v) => v.truckSizeCategory ?? NONE, mobileCell: (v) => v.truckSizeCategory },
      { id: 'garage', header: 'Garage', cell: (v) => v.garage?.name ?? NONE, mobileCell: (v) => v.garage?.name },
      { id: 'status', header: 'Status', mobile: 'badge', cell: (v) => <StatusBadge status={v.status} /> },
      {
        id: 'ticket',
        header: 'Open ticket',
        cell: (v) => (v.openTicket ? <TicketLink ticket={v.openTicket} /> : NONE),
        mobileCell: (v) => v.openTicket && <TicketLink ticket={v.openTicket} />,
      },
    ],
    [],
  );

  return (
    <div className="flex flex-col gap-4">
      {inSlot(
        slots.search,
        <FindInput
          label="Find a truck"
          placeholder="Plate, model or garage"
          value={query}
          onChange={(next) => {
            setQuery(next);
            setPage(1);
          }}
        />,
      )}
      <div className="flex flex-col gap-x-4 gap-y-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Scrolls sideways on a phone instead of wrapping */}
        {/* Vertical padding keeps the focus ring of the first and last chip from being clipped; the right fade (phones only) says more chips are off screen */}
        <div className="-mx-4 -my-1 overflow-x-auto mask-r-from-95% px-4 py-1 md:mx-0 md:px-0 md:mask-none">
          <SegmentedControl aria-label="Status" value={chip} onValueChange={(next) => changeChip(next as StatusChip)}>
            {STATUS_CHIPS.map((value) => (
              <SegmentedControlItem key={value} value={value}>
                {value === 'ALL' ? 'All' : statusLabel(value)}
                {vehicles.state === 'ready' && <span className="tabular-nums text-caption">{counts[value].toLocaleString()}</span>}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        {/* Spec 0029, AC-4: how fresh the copy is */}
        {synced && (
          <p className="text-small text-muted-foreground">
            Updated from VMMMS{' '}
            <time dateTime={synced} title={formatDateTime(synced)}>
              {formatRelativeTime(synced)}
            </time>
          </p>
        )}
      </div>
      <SettingsTable
        errorKind="page"
        columns={columns}
        rows={shown}
        getRowId={(v) => v.id}
        state={vehicles.state}
        onRetry={vehicles.retry}
        errorMessage={vehicles.errorMessage}
        label="Vehicles"
        onRowClick={openHistory}
        rowNavigation
        rowActions={rowActions}
        rowActionsLabel={(v) => `Actions for ${v.plateNumber}`}
        pagination={{ page: currentPage, pageSize: PAGE_SIZE, total: matching.length, onPageChange: setPage, hideGoTo: true, hideWhenSingle: true, pageInfo: (at) => pageRange(at, PAGE_SIZE, matching.length) }}
        empty={{
          title: filtered ? 'No vehicle matches.' : 'No trucks from VMMMS yet.',
          description: filtered ? 'Try another search or status.' : 'Trucks appear here once VMMMS Operations adds them.',
          icon: Truck,
        }}
      />
      {history && (
        // Spec 0036, AC-8 and AC-10: the truck history, starting on Everything
        <TruckHistoryDialog
          key={history.key}
          vehicleId={history.vehicle.id}
          plate={history.vehicle.plateNumber}
          initialView="all"
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          finalFocusRef={menuTrigger}
        />
      )}
    </div>
  );
}
