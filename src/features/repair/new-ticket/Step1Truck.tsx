import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, History, Search, Truck, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { ListError } from '@/components/shared/ListError';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlateText } from '@/components/shared/PlateText';
import { PriorityBadge } from '@/components/shared/PriorityBadge';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { cn } from '@/lib/utils';
import type { UpcomingTrips } from '@/lib/api/expediteApi';
import type { DriverOption, GarageOption } from '@/lib/api/vrmsConfigApi';
import { formatNearDateTime, formatShortDate } from '@/lib/utils/format';
import { driverMarks, markDate, tripDateTime, upcomingTripTimes, visibleTrucks, type NewTicketValidation } from './logic';
import type { ReadState } from './useNewTicketData';
import type {
  NewTicketFormState,
  NewTicketTruck,
  NewTicketTruckTrip,
  LastDriverAnswer,
  NewTicketVehicleSummary,
} from './types';
import { makeAndModel } from '@/features/settings/lib/vehicleStatus';

const ALL_GARAGES = '__all__';

export interface Step1TruckProps {
  now: Date;
  values: NewTicketFormState;
  garages: GarageOption[];
  trucks: NewTicketTruck[];
  tripsByVehicleId: Record<string, NewTicketTruckTrip>;
  tripsLoading: boolean;
  /** The highlighted row; the panel previews it. */
  highlightedId: string | null;
  search: string;
  previewSummary: NewTicketVehicleSummary | null;
  selectedSchedule: UpcomingTrips | null;
  drivers: DriverOption[];
  summaryRead: ReadState;
  /** Spec 0052, AC-42 and AC-43: the picked truck's driver candidates. */
  lastDriver: LastDriverAnswer | null;
  lastDriverLoading: boolean;
  driversRead: ReadState;
  /** "Truck not listed? Ask VMMS to add it" and the requests waiting (spec 0029, AC-32). */
  registerSlot?: ReactNode;
  driverOptional: boolean;
  validation: NewTicketValidation;
  showValidationErrors: boolean;
  onHighlightChange: (vehicleId: string | null) => void;
  onSearchChange: (search: string) => void;
  onGarageChange: (garageId: string) => void;
  onPickTruck: (truck: NewTicketTruck) => void;
  onOdometerChange: (value: string) => void;
  onSelectDriver: (driverId: string, driverLabel: string) => void;
  onDriverSearchChange: (q: string) => void;
  onToggleAddingDriver: (adding: boolean) => void;
  onNewDriverNameChange: (value: string) => void;
  onNewDriverLicenseChange: (value: string) => void;
}

function formatKm(km: number | null) {
  return km === null ? '—' : `${km.toLocaleString('en-US')} km`;
}

export function Step1Truck({
  now,
  values,
  garages,
  trucks,
  tripsByVehicleId,
  tripsLoading,
  highlightedId,
  search,
  previewSummary,
  selectedSchedule,
  drivers,
  summaryRead,
  lastDriver,
  lastDriverLoading,
  driversRead,
  registerSlot,
  driverOptional,
  validation,
  showValidationErrors,
  onHighlightChange,
  onSearchChange,
  onGarageChange,
  onPickTruck,
  onOdometerChange,
  onSelectDriver,
  onDriverSearchChange,
  onToggleAddingDriver,
  onNewDriverNameChange,
  onNewDriverLicenseChange,
}: Step1TruckProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selectedGarage = garages.find((g) => g.id === values.garageId) ?? null;
  const showGarageCol = !values.garageId;

  const {
    ready: readyTrucks,
    busy: busyTrucks,
    ordered: visibleOrdered,
  } = useMemo(() => visibleTrucks(trucks, search, values.garageId), [search, trucks, values.garageId]);

  // AC-3: ArrowUp / ArrowDown move the highlight, Enter picks the highlighted truck. Only from the
  // page itself, the search box and the list, so open pickers and dialogs keep their own keys.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inList = Boolean(target && listRef.current?.contains(target));
      if (!inList && target !== document.body && target !== searchRef.current) return;
      if (event.defaultPrevented) return;

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (visibleOrdered.length === 0) return;
        const idx = visibleOrdered.findIndex((t) => t.id === highlightedId);
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = idx < 0 ? 0 : Math.max(0, Math.min(visibleOrdered.length - 1, idx + delta));
        const nextTruck = visibleOrdered[nextIdx];
        if (!nextTruck) return;
        event.preventDefault();
        onHighlightChange(nextTruck.id);
        const row = listRef.current?.querySelector<HTMLElement>(`[data-truck-id="${nextTruck.id}"]`);
        if (inList) row?.focus();
        row?.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter') {
        // A focused row or button already acts on Enter by itself
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'A')) return;
        const candidate = visibleOrdered.find((t) => t.id === highlightedId);
        if (!candidate) return;
        event.preventDefault();
        onPickTruck(candidate);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [highlightedId, onHighlightChange, onPickTruck, visibleOrdered]);

  const shownTruck = trucks.find((t) => t.id === highlightedId) ?? null;
  const isPreview = !shownTruck || shownTruck.id !== values.vehicleId;
  const shownSummary = previewSummary && shownTruck && previewSummary.id === shownTruck.id ? previewSummary : null;
  const shownTripInfo = shownTruck ? tripsByVehicleId[shownTruck.id] : undefined;
  // The list row and the summary can arrive apart; either one means the truck is in repair
  const inRepair = Boolean(shownTruck?.openTicket || shownSummary?.openTicket);
  const openRef = shownSummary?.openTicket ?? shownTruck?.openTicket ?? null;

  const awayNote =
    !isPreview &&
    shownTruck &&
    selectedGarage &&
    shownTruck.homeGarage &&
    shownTruck.homeGarage.id !== selectedGarage.id
      ? `Home garage ${shownTruck.homeGarage.name}, repairing here at ${selectedGarage.name}`
      : null;

  const driverOptions = useMemo<ComboboxOption[]>(() => {
    const marks = driverMarks(lastDriver, now);
    const label = (id: string, name: string) => (marks.has(id) ? `${name} (${marks.get(id)})` : name);
    const rows: ComboboxOption[] = drivers.map((d) => ({
      value: d.id,
      label: label(d.id, d.name),
      description: d.licenseNumber,
      keywords: [d.name, d.licenseNumber ?? ''],
    }));
    // The server lists only some drivers: keep the picked one visible by name (spec 0016, AC-13)
    if (values.driverId && !rows.some((row) => row.value === values.driverId)) {
      rows.unshift({ value: values.driverId, label: label(values.driverId, values.driverLabel) });
    }
    return rows;
  }, [drivers, lastDriver, now, values.driverId, values.driverLabel]);

  // Panel next trip: prefer the picked truck's schedule endpoint when picked, else the list batch trip.
  const panelTrip = useMemo(() => {
    if (!shownTruck) return { available: true, nextAt: null as Date | null, moreThisWeek: 0 };
    if (!isPreview && selectedSchedule) {
      if (!selectedSchedule.available) return { available: false, nextAt: null, moreThisWeek: 0 };
      const upcoming = upcomingTripTimes(selectedSchedule.items, now);
      const weekEnd = now.getTime() + 7 * 86_400_000;
      const withinWeek = upcoming.filter((x) => x.at.getTime() <= weekEnd);
      return {
        available: true,
        nextAt: upcoming[0]?.at ?? null,
        moreThisWeek: Math.max(0, withinWeek.length - 1),
      };
    }
    if (!shownTripInfo) return { available: true, nextAt: null, moreThisWeek: 0 };
    if (!shownTripInfo.available) return { available: false, nextAt: null, moreThisWeek: 0 };
    return {
      available: true,
      nextAt: tripDateTime(shownTripInfo.next),
      moreThisWeek: Math.max(0, shownTripInfo.countThisWeek - 1),
    };
  }, [isPreview, now, selectedSchedule, shownTripInfo, shownTruck]);

  const groupHeading = search.trim()
    ? 'Matches'
    : selectedGarage
      ? `At ${selectedGarage.name}`
      : 'All garages';

  const rowCols = showGarageCol ? 'new-ticket-truck-cols-all' : 'new-ticket-truck-cols';
  const showOdoErr = showValidationErrors && Boolean(validation.odometerError);
  const showDriverErr = showValidationErrors && Boolean(validation.driverError);
  const showNewNameErr = showValidationErrors && Boolean(validation.newDriverNameError);
  const showNewLicErr = showValidationErrors && Boolean(validation.newDriverLicenseError);

  const renderTruckRow = (truck: NewTicketTruck) => {
    const isSelected = values.vehicleId === truck.id;
    const isHl = highlightedId === truck.id;
    const otherGarage = Boolean(selectedGarage && truck.homeGarage && truck.homeGarage.id !== selectedGarage.id);
    const tripInfo = tripsByVehicleId[truck.id];
    const tripAt = tripInfo?.available ? tripDateTime(tripInfo.next) : null;

    return (
      <button
        key={truck.id}
        type="button"
        role="option"
        aria-selected={isSelected}
        data-truck-id={truck.id}
        tabIndex={isHl ? 0 : -1}
        onFocus={() => onHighlightChange(truck.id)}
        onClick={() => onPickTruck(truck)}
        onMouseEnter={() => {
          if (!values.vehicleId) onHighlightChange(truck.id);
        }}
        className={cn(
          'grid w-full grid-cols-1 gap-x-3 gap-y-1 border-b border-divider px-3.5 py-2.5 text-left transition-colors outline-none md:items-center',
          rowCols,
          'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          isSelected
            ? 'border-l-3 border-l-primary bg-info-bg'
            : isHl
              ? 'bg-accent'
              : 'bg-card hover:bg-background',
          truck.openTicket && !isSelected && 'opacity-85',
        )}
      >
        <div className="flex items-center justify-between gap-2 md:block">
          <PlateText plate={truck.plateNumber} />
          <span className="text-caption text-muted-foreground tabular-nums md:hidden">
            {truck.openTicket ? (
              <StatusBadge status={truck.openTicket.repairStatus} />
            ) : (
              formatKm(truck.lastOdometer)
            )}
          </span>
        </div>

        <div className="min-w-0">
          <div className="truncate text-small text-foreground">
            {makeAndModel(truck)}
          </div>
          {otherGarage && truck.homeGarage && (
            <div className="text-caption text-warning">Home garage {truck.homeGarage.name}</div>
          )}
        </div>

        {showGarageCol && (
          <div className="truncate text-caption text-muted-foreground">
            {truck.homeGarage?.name ?? '—'}
          </div>
        )}

        {truck.openTicket ? (
          <>
            <div className="font-mono text-caption whitespace-nowrap text-muted-foreground">
              {truck.openTicket.repairNumber}
            </div>
            <div className="hidden justify-end md:flex">
              <StatusBadge status={truck.openTicket.repairStatus} />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 text-caption text-muted-strong tabular-nums">
              {tripsLoading && !tripInfo ? (
                <span className="inline-block h-3.5 w-24 rounded-sm bg-muted" aria-label="Loading trips" />
              ) : tripInfo && !tripInfo.available ? (
                <span className="text-muted-foreground">Trips unavailable</span>
              ) : tripAt ? (
                <>
                  <Truck aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{formatNearDateTime(tripAt, now)}</span>
                </>
              ) : (
                <span className="text-muted-foreground">{tripInfo ? 'No trip booked' : '—'}</span>
              )}
            </div>
            <div className="hidden text-right text-small text-muted-strong tabular-nums md:block">
              {formatKm(truck.lastOdometer)}
            </div>
          </>
        )}
      </button>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 px-4 pt-3.5 pb-4 md:px-5">
      <div className="grid shrink-0 grid-cols-1 items-end gap-3 new-ticket-step1-top">
        <div>
          <label htmlFor="nt-garage" className="mb-1 block text-label">
            Garage
          </label>
          <Select
            value={values.garageId || ALL_GARAGES}
            onValueChange={(val) => onGarageChange(val === ALL_GARAGES ? '' : val)}
          >
            <SelectTrigger id="nt-garage" className="w-full">
              <SelectValue placeholder="All garages" />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectItem value={ALL_GARAGES}>All garages</SelectItem>
              {garages.map((g) => (
                <SelectItem key={g.id} value={g.id}>
                  {g.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label htmlFor="nt-truck-search" className="mb-1 block text-label">
            Truck
          </label>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="nt-truck-search"
              ref={searchRef}
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={
                selectedGarage
                  ? `Search plate or model. Finds trucks in every garage, not only ${selectedGarage.name}`
                  : 'Search plate, model or garage'
              }
              autoComplete="off"
              className="pl-9"
            />
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 new-ticket-side-grid">
        <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-card-edge bg-card">
          <div
            className={cn(
              'hidden shrink-0 items-center gap-3 border-b border-divider bg-table-head px-3.5 py-2 text-label md:grid',
              rowCols,
            )}
          >
            <span>Plate</span>
            <span>Model</span>
            {showGarageCol && <span>Garage</span>}
            <span>Next BMS trip</span>
            <span className="text-right">Odometer</span>
          </div>

          <div ref={listRef} role="listbox" aria-label="Trucks" className="min-h-0 flex-1 overflow-y-auto">
            {readyTrucks.length > 0 && (
              <>
                <div className="bg-card px-3.5 pt-2.5 pb-1 text-caption font-medium text-muted-foreground tabular-nums">
                  {groupHeading} <span className="ml-1">{readyTrucks.length}</span>
                </div>
                {readyTrucks.map(renderTruckRow)}
              </>
            )}

            {busyTrucks.length > 0 && (
              <>
                <div
                  className={cn(
                    'grid grid-cols-1 items-end gap-x-3 border-t border-divider bg-card px-3.5 pt-3 pb-1 text-caption font-medium text-muted-foreground',
                    rowCols,
                  )}
                >
                  <span className="md:col-span-2 tabular-nums">
                    Already in repair <span className="ml-1">{busyTrucks.length}</span>
                  </span>
                  {showGarageCol && <span className="hidden md:block" />}
                  <span className="hidden md:block">Open ticket</span>
                  <span className="hidden text-right md:block">Status</span>
                </div>
                {busyTrucks.map(renderTruckRow)}
              </>
            )}

            {readyTrucks.length === 0 && busyTrucks.length === 0 && (
              <div className="px-4 py-10 text-center text-small text-muted-foreground">
                No truck matches.
              </div>
            )}
          </div>
          {registerSlot && !values.vehicleId && <div className="shrink-0 border-t border-divider px-3.5 py-2">{registerSlot}</div>}
        </div>

        <aside
          aria-label="Truck details"
          className="flex min-h-0 flex-col gap-3 overflow-y-auto rounded-xl bg-muted p-4"
        >
          {!shownTruck ? (
            <p className="py-10 text-center text-small text-muted-foreground">
              No truck matches. Try the plate or the model.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <PlateText plate={shownTruck.plateNumber} className="text-heading" />
                  <span className="text-small text-muted-foreground">
                    {makeAndModel(shownTruck)}
                  </span>
                </div>
                {shownSummary?.retirementPending ? (
                  <p className="text-small font-medium text-warning">
                    VMMMS is deciding whether to retire this truck. It takes no new ticket until VMMMS answers.
                  </p>
                ) : inRepair ? (
                  <div className="inline-flex items-center gap-1.5 text-small font-medium text-warning">
                    <AlertTriangle aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Already in repair</span>
                  </div>
                ) : isPreview ? (
                  <div className="text-small text-muted-foreground">
                    Highlighted. Press Enter or click it to pick it.
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-small font-medium text-success">
                    <Check aria-hidden="true" className="size-3.5 shrink-0" />
                    <span>Ready for a new ticket</span>
                  </div>
                )}
                {awayNote && <p className="text-caption text-muted-foreground">{awayNote}</p>}
              </div>

              {summaryRead.failed && !shownSummary && (
                <ListError message="The truck’s details didn’t load. You can still create the ticket." onRetry={summaryRead.retry} />
              )}

              {inRepair && openRef ? (
                <>
                  <p className="text-caption text-muted-foreground">
                    A truck has one open ticket at a time, so new issues go on this one.
                  </p>
                  <section className="flex flex-col gap-2 border-t border-border pt-3">
                    <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                      <Wrench aria-hidden="true" className="size-4 text-muted-foreground" />
                      <span>Its open ticket</span>
                    </div>
                    <dl className="grid items-baseline gap-x-2.5 gap-y-2 text-small new-ticket-kv-cols">
                      <dt className="text-caption text-muted-foreground">Ticket</dt>
                      <dd className="font-mono text-caption font-medium whitespace-nowrap text-foreground">
                        {openRef.repairNumber}
                      </dd>
                      <dt className="text-caption text-muted-foreground">Status</dt>
                      <dd>
                        <StatusBadge status={openRef.repairStatus} />
                      </dd>
                      {shownSummary?.openTicket && (
                        <>
                          <dt className="text-caption text-muted-foreground">Priority</dt>
                          <dd>
                            <PriorityBadge priority={shownSummary.openTicket.priority} />
                          </dd>
                          <dt className="text-caption text-muted-foreground">Due</dt>
                          <dd className="tabular-nums text-foreground">
                            {shownSummary.openTicket.dueAt
                              ? formatNearDateTime(shownSummary.openTicket.dueAt, now)
                              : 'Not set'}
                          </dd>
                          <dt className="text-caption text-muted-foreground">Mechanic</dt>
                          <dd className="text-foreground">
                            {shownSummary.openTicket.mechanics.length > 0
                              ? shownSummary.openTicket.mechanics.join(', ')
                              : 'Unassigned'}
                          </dd>
                          <dt className="text-caption text-muted-foreground">Issues</dt>
                          <dd className="flex flex-col gap-0.5 text-foreground">
                            {shownSummary.openTicket.issues.map((item, idx) => (
                              <span key={idx}>{item}</span>
                            ))}
                          </dd>
                        </>
                      )}
                    </dl>
                    {!shownSummary?.openTicket && (
                      <span className="h-16 w-full rounded-sm bg-card" aria-label="Loading the open ticket" />
                    )}
                  </section>
                  {!isPreview && (
                    <Button asChild className="mt-1 w-full">
                      <Link to={`/repairs/${openRef.id}?addIssue=1`}>
                        Add the new issues to this ticket
                      </Link>
                    </Button>
                  )}
                </>
              ) : (
                <>
                  {!isPreview && (
                    <section data-visit-field="true" className="flex flex-col gap-2.5 border-t border-border pt-3">
                      <div className="text-small font-semibold text-foreground">This visit</div>

                      <div>
                        <div className="mb-1 flex items-baseline justify-between gap-2">
                          <label htmlFor="nt-odometer" className="text-label">
                            Odometer (km)
                          </label>
                          <span className="text-caption text-muted-foreground tabular-nums">
                            VMMMS last read{' '}
                            <strong className="font-medium text-muted-strong">
                              {(shownSummary?.vmmsOdometer ?? shownTruck.lastOdometer)?.toLocaleString('en-US') ?? '—'}
                            </strong>
                          </span>
                        </div>
                        <Input
                          id="nt-odometer"
                          inputMode="numeric"
                          value={values.odometerReading}
                          onChange={(e) => onOdometerChange(e.target.value)}
                          placeholder="Reading on the dashboard"
                          aria-invalid={showOdoErr || undefined}
                          className="tabular-nums"
                        />
                        {showOdoErr && (
                          <p className="mt-1 text-caption text-error" role="alert">
                            {validation.odometerError}
                          </p>
                        )}
                      </div>

                      <div>
                        <div className="mb-1 flex items-baseline justify-between gap-2">
                          <label htmlFor="nt-driver" className="text-label">
                            Driver{driverOptional ? ' (optional for referral)' : ''}
                          </label>
                          <button
                            type="button"
                            onClick={() => onToggleAddingDriver(!values.addingDriver)}
                            className="text-caption font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                          >
                            {values.addingDriver ? 'Choose an existing driver' : 'Add new driver'}
                          </button>
                        </div>

                        {!values.addingDriver ? (
                          <>
                            <Combobox
                              id="nt-driver"
                              options={driverOptions}
                              value={values.driverId}
                              onValueChange={(id) => {
                                const picked = drivers.find((d) => d.id === id);
                                // Not in the list: it is the picked driver's own row, so its name stays
                                onSelectDriver(id, picked?.name ?? (id === values.driverId ? values.driverLabel : ''));
                              }}
                              onSearchChange={onDriverSearchChange}
                              serverFiltered
                              placeholder={
                                lastDriverLoading && !values.driverTouched
                                  ? "Looking up the last driver…"
                                  : "Choose a driver"
                              }
                              searchPlaceholder="Search driver name or license"
                              emptyText="No driver matches."
                              aria-invalid={showDriverErr || undefined}
                            />
                            {driversRead.failed && <ListError message="The drivers didn’t load." onRetry={driversRead.retry} />}
                            {showDriverErr && (
                              <p className="mt-1 text-caption text-error" role="alert">
                                {validation.driverError}
                              </p>
                            )}
                          </>
                        ) : (
                          <div className="flex flex-col gap-2">
                            <div>
                              <Input
                                id="nt-driver"
                                value={values.newDriverName}
                                onChange={(e) => onNewDriverNameChange(e.target.value)}
                                placeholder="Driver full name"
                                aria-label="New driver name"
                                aria-invalid={showNewNameErr || undefined}
                              />
                              {showNewNameErr && (
                                <p className="mt-1 text-caption text-error" role="alert">
                                  {validation.newDriverNameError}
                                </p>
                              )}
                            </div>
                            <div>
                              <Input
                                value={values.newDriverLicense}
                                onChange={(e) => onNewDriverLicenseChange(e.target.value.toUpperCase())}
                                placeholder="License (A01-23-456789)"
                                aria-label="New driver LTO license number"
                                aria-invalid={showNewLicErr || undefined}
                                className="tabular-nums"
                              />
                              {showNewLicErr && (
                                <p className="mt-1 text-caption text-error" role="alert">
                                  {validation.newDriverLicenseError}
                                </p>
                              )}
                            </div>
                            {values.fromBmsTrip &&
                              lastDriver?.lastTrip &&
                              !lastDriver.lastTrip.driverId && (
                                <p className="text-caption text-muted-foreground">
                                  From BMS: last trip{" "}
                                  {markDate(lastDriver.lastTrip.endedAt, now)},{" "}
                                  {lastDriver.lastTrip.bookingNumber}
                                </p>
                              )}
                          </div>
                        )}
                      </div>
                    </section>
                  )}

                  <section className="flex flex-col gap-1.5 border-t border-border pt-3">
                    <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                      <Truck aria-hidden="true" className="size-4 text-muted-foreground" />
                      <span>Next BMS trip</span>
                    </div>
                    {!panelTrip.available ? (
                      <p className="text-small text-muted-foreground">Trips unavailable</p>
                    ) : panelTrip.nextAt ? (
                      <div className="flex items-baseline justify-between gap-2 text-small">
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatNearDateTime(panelTrip.nextAt, now)}
                        </span>
                        {panelTrip.moreThisWeek > 0 && (
                          <span className="text-caption text-muted-foreground tabular-nums">
                            {panelTrip.moreThisWeek} more this week
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-small text-muted-foreground">None booked</p>
                    )}
                  </section>

                  {(isPreview || !showValidationErrors) && (
                    <section className="flex flex-col gap-2 border-t border-border pt-3">
                      <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                        <History aria-hidden="true" className="size-4 text-muted-foreground" />
                        <span>Recent repairs</span>
                      </div>
                      {shownSummary && shownSummary.recentRepairs.length > 0 ? (
                        <div className="flex flex-col gap-2">
                          {shownSummary.recentRepairs.slice(0, isPreview ? 3 : awayNote ? 1 : 2).map((item) => (
                            <div key={item.repairNumber} className="grid grid-cols-1 gap-0.5 text-small">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="truncate font-medium text-foreground">{item.work}</span>
                                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                                  {item.closedAt ? formatShortDate(item.closedAt, now) : '—'}
                                </span>
                              </div>
                              <span className="text-caption text-muted-foreground">
                                {item.mechanics.join(', ') || 'Unassigned'}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : !shownSummary ? (
                        <p className="text-small text-muted-foreground">{summaryRead.failed ? 'Not loaded' : 'Loading…'}</p>
                      ) : (
                        <p className="text-small text-muted-foreground">No repairs in VRMS yet</p>
                      )}
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
