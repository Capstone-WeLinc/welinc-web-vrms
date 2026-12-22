import { useMemo } from 'react';
import { AlertTriangle, BookOpen, Calendar, Check, Clock, History, Truck, Wrench } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlateText } from '@/components/shared/PlateText';
import { cn } from '@/lib/utils';
import type { AccountType, PriorityLevel } from '@/types';
import type { UpcomingTrips } from '@/lib/api/expediteApi';
import type { IssueCategory } from '@/lib/api/knowledgeApi';
import type { LookupOption } from '@/lib/api/vrmsConfigApi';
import {
  formatClockTime,
  formatHours,
  formatNearDateTime,
  formatNearDay,
  formatShortDate,
} from '@/lib/utils/format';
import { VMMS_PRIORITY_LABEL } from '../lib/inspection';
import { CustomCalendarPopover } from './CustomCalendarPopover';
import { ListError } from '@/components/shared/ListError';
import type { ReadState } from './useNewTicketData';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  computeShiftEndSummary,
  customDueToDate,
  formatHorizonSpan,
  mechanicFreeFrom,
  rankAssignees,
  shortSystemLabel,
  suggestedPriority,
  teamEarliestStart,
  upcomingTripTimes,
  type NewTicketValidation,
} from './logic';
import type {
  NewTicketAssignee,
  NewTicketFormState,
  NewTicketOptions,
  NewTicketTruck,
} from './types';

export interface Step3BillingWhenWhoProps {
  now: Date;
  values: NewTicketFormState;
  options: NewTicketOptions;
  truck: NewTicketTruck | null;
  garageName: string;
  selectedSchedule: UpcomingTrips | null;
  priorityDues: Record<PriorityLevel, Date>;
  /** Spec 0052, AC-19: from the VMMS referral; a hint only, it never picks the ticket's priority. */
  vmmsPriority?: keyof typeof VMMS_PRIORITY_LABEL | null;
  /** Null while a custom due date has no full day and time yet. */
  activeDueAt: Date | null;
  workHours: number;
  categories: IssueCategory[];
  corporations: LookupOption[];
  corporationsRead: ReadState;
  assigneesRead: ReadState & { loading: boolean };
  rankedAssignees: NewTicketAssignee[];
  /** Mechanics from other garages found by a search; shown while ticked or found by the text. */
  extraAssignees: NewTicketAssignee[];
  searchHitIds: ReadonlySet<string>;
  mechanicSearch: string;
  onMechanicSearch: (text: string) => void;
  comebackIds: ReadonlySet<string>;
  droppedMechanicNote: string | null;
  validation: NewTicketValidation;
  showValidationErrors: boolean;
  onSelectPriority: (priority: PriorityLevel) => void;
  onToggleCustomDue: (enable: boolean) => void;
  onCustomDayChange: (day: string) => void;
  onCustomTimeChange: (time: string) => void;
  onAccountTypeChange: (accountType: AccountType) => void;
  onCorporationChange: (corporationId: string) => void;
  onToggleMechanic: (mechanicId: string) => void;
}

export function Step3BillingWhenWho({
  now,
  values,
  options,
  truck,
  garageName,
  selectedSchedule,
  priorityDues,
  vmmsPriority,
  activeDueAt,
  workHours,
  categories,
  corporations,
  corporationsRead,
  assigneesRead,
  rankedAssignees,
  extraAssignees,
  searchHitIds,
  mechanicSearch,
  onMechanicSearch,
  comebackIds,
  droppedMechanicNote,
  validation,
  showValidationErrors,
  onSelectPriority,
  onToggleCustomDue,
  onCustomDayChange,
  onCustomTimeChange,
  onAccountTypeChange,
  onCorporationChange,
  onToggleMechanic,
}: Step3BillingWhenWhoProps) {
  const isCustom = values.dueMode === 'custom' && options.canSetDueDate;
  const customDate = isCustom ? customDueToDate(values.customDay, values.customTime) : null;

  const { nextTripAt, tripDays, tripsAvailable } = useMemo(() => {
    if (!truck || !selectedSchedule) {
      return { nextTripAt: null as Date | null, tripDays: new Set<string>(), tripsAvailable: true };
    }
    if (!selectedSchedule.available) {
      return { nextTripAt: null, tripDays: new Set<string>(), tripsAvailable: false };
    }
    const upcoming = upcomingTripTimes(selectedSchedule.items, now);
    return {
      nextTripAt: upcoming[0]?.at ?? null,
      tripDays: new Set(upcoming.map(({ item }) => item.serviceDate.slice(0, 10))),
      tripsAvailable: true,
    };
  }, [now, selectedSchedule, truck]);

  const suggested = useMemo(() => suggestedPriority(priorityDues, nextTripAt), [nextTripAt, priorityDues]);

  const categoriesById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const ticketCategoryIds = useMemo(
    () => [...new Set(values.issues.map((i) => i.categoryId).filter(Boolean))],
    [values.issues],
  );
  const ticketSystems = useMemo(
    () =>
      ticketCategoryIds
        .map((id) => categoriesById.get(id))
        .filter((c): c is IssueCategory => Boolean(c)),
    [categoriesById, ticketCategoryIds],
  );

  // AC-13: With an issue that has no system yet, the card says "Work time shows once the issues have a system".
  const anyIssueMissingSystem = values.issues.length === 0 || values.issues.some((i) => !i.categoryId);

  const selectedAssignees = useMemo(
    () =>
      values.mechanicIds
        .map((id) => rankedAssignees.find((m) => m.id === id) ?? extraAssignees.find((m) => m.id === id))
        .filter((m): m is NewTicketAssignee => Boolean(m)),
    [extraAssignees, rankedAssignees, values.mechanicIds],
  );

  // The garage's own mechanics, narrowed by the typed text. Mechanics from other garages show
  // only when ticked or found by the text, each labelled with its own garage.
  const ownIds = useMemo(() => new Set(rankedAssignees.map((m) => m.id)), [rankedAssignees]);
  const listedAssignees = useMemo(() => {
    const text = mechanicSearch.trim().toLowerCase();
    const own = text
      ? rankedAssignees.filter((m) => m.name.toLowerCase().includes(text) || (m.email ?? '').includes(text))
      : rankedAssignees;
    const extra = extraAssignees.filter((m) => values.mechanicIds.includes(m.id) || (text !== '' && searchHitIds.has(m.id)));
    return [...own, ...rankAssignees(extra, ticketCategoryIds)];
  }, [extraAssignees, mechanicSearch, rankedAssignees, searchHitIds, ticketCategoryIds, values.mechanicIds]);

  const earliestStart = useMemo(
    () => teamEarliestStart(selectedAssignees, now),
    [now, selectedAssignees],
  );
  const readyAt = useMemo(
    () => new Date(earliestStart.getTime() + Math.round(workHours * 3_600_000)),
    [earliestStart, workHours],
  );

  const whenHint = isCustom
    ? 'The custom date is the due date. The priority still sets the queue order.'
    : nextTripAt && suggested
      ? `Suggested: ${PRIORITY_LABELS[suggested]}, the lowest priority due before the BMS trip.`
      : nextTripAt
        ? 'No priority is due before the BMS trip.'
        : 'The priority sets the due date and the queue order.';

  const customNotice = useMemo(() => {
    if (!isCustom) return null;
    if (!customDate) return { kind: 'error' as const, text: 'Pick a day and a time (24 hour)' };
    if (customDate.getTime() <= now.getTime()) return { kind: 'error' as const, text: 'Pick a time after now' };
    if (!anyIssueMissingSystem && workHours > 0 && customDate.getTime() - now.getTime() < workHours * 3_600_000) {
      return { kind: 'warn' as const, text: `Less than the ${formatHours(workHours)} the issues need` };
    }
    return null;
  }, [anyIssueMissingSystem, customDate, isCustom, now, workHours]);

  const dueMs = activeDueAt?.getTime() ?? null;
  const dueDeltaMs = dueMs === null ? null : dueMs - now.getTime();
  const readyAfterDue = !anyIssueMissingSystem && workHours > 0 && dueMs !== null && readyAt.getTime() > dueMs;
  const readyBeforeTrip = Boolean(nextTripAt && readyAt.getTime() <= nextTripAt.getTime());

  const showCorpError = showValidationErrors && Boolean(validation.corporationError);

  const shiftSummary = useMemo(
    () => computeShiftEndSummary(options.shiftEnd, now, anyIssueMissingSystem ? 0 : workHours),
    [anyIssueMissingSystem, now, options.shiftEnd, workHours],
  );

  const mergedJobs = useMemo(() => {
    if (selectedAssignees.length < 2) return [];
    const list = selectedAssignees.flatMap((m) =>
      m.openJobs.map((job) => ({
        mechanicFirstName: m.name.split(/\s+/)[0] || m.name,
        plate: job.plate,
        work: job.work,
        dueAt: job.dueAt,
        dueMs: job.dueAt ? Date.parse(job.dueAt) : Infinity,
      })),
    );
    return list.sort((a, b) => a.dueMs - b.dueMs);
  }, [selectedAssignees]);

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 px-4 pt-3.5 pb-4 new-ticket-side-grid md:px-5">
      <div className="flex min-h-0 flex-col gap-3">
        <section aria-label="When" className="flex shrink-0 flex-col gap-2">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h3 className="text-body font-semibold text-foreground">When</h3>
            <p className="text-caption text-muted-foreground">{whenHint}</p>
          </div>

          <div
            className={cn(
              'grid gap-1.5',
              options.canSetDueDate ? 'new-ticket-pri-cards-5' : 'grid-cols-2 sm:grid-cols-4',
            )}
          >
            <div role="radiogroup" aria-label="Priority" className="contents">
            {PRIORITY_ORDER.map((level) => {
              const selected = values.priority === level;
              const isSuggested = !isCustom && suggested === level && Boolean(nextTripAt);
              const due = priorityDues[level];
              return (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelectPriority(level)}
                  className={cn(
                    'flex min-w-0 flex-col items-start gap-0.5 rounded-xl border px-2.5 py-2 text-left transition-colors outline-none',
                    'focus-visible:ring-2 focus-visible:ring-ring',
                    selected && !isCustom
                      ? level === 'CRITICAL'
                        ? 'border-destructive bg-error-bg ring-1 ring-destructive'
                        : 'border-primary bg-info-bg ring-1 ring-primary'
                      : selected && isCustom
                        ? 'border-primary bg-info-bg'
                        : 'border-border bg-card hover:bg-background',
                  )}
                >
                  <span className="mb-0.5 flex flex-wrap items-center gap-1.5 text-small font-semibold text-foreground">
                    <span>{PRIORITY_LABELS[level]}</span>
                    {isSuggested && (
                      <span className="inline-flex items-center rounded-pill bg-success-bg px-1.5 py-0.5 text-caption font-semibold text-success">
                        Suggested
                      </span>
                    )}
                  </span>
                  {isCustom ? (
                    <span className="text-caption text-muted-foreground">
                      {selected ? 'Sets the order' : 'Order only'}
                    </span>
                  ) : (
                    <>
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {formatNearDay(due, now)}
                      </span>
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {formatClockTime(due)}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
            </div>

            {options.canSetDueDate && (
              <button
                type="button"
                aria-pressed={isCustom}
                onClick={() => onToggleCustomDue(!isCustom)}
                className={cn(
                  'flex min-w-0 flex-col items-start gap-0.5 rounded-xl border px-2.5 py-2 text-left transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring',
                  isCustom
                    ? 'border-solid border-primary bg-info-bg ring-1 ring-primary'
                    : 'border-dashed border-border bg-card hover:bg-background',
                )}
              >
                <span className="mb-0.5 flex items-center gap-1.5 text-small font-semibold text-foreground">
                  <Calendar aria-hidden="true" className="size-3.5 shrink-0" />
                  <span>Custom</span>
                </span>
                <span className="text-caption text-muted-foreground">
                  {isCustom ? 'Set, see below' : 'Your own day and time'}
                </span>
              </button>
            )}
          </div>

          {vmmsPriority && <p className="text-caption text-muted-foreground">VMMMS priority: {VMMS_PRIORITY_LABEL[vmmsPriority]}</p>}

          {isCustom && (
            <div className="flex flex-wrap items-center gap-2.5 rounded-lg bg-info-bg px-3 py-2">
              <span className="text-label font-medium text-foreground">Custom due</span>
              <CustomCalendarPopover
                now={now}
                value={values.customDay}
                tripDays={tripDays}
                onChange={onCustomDayChange}
              />
              <div className="relative">
                <Clock
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={values.customTime}
                  onChange={(e) => onCustomTimeChange(e.target.value)}
                  placeholder="17:00"
                  inputMode="numeric"
                  maxLength={5}
                  aria-label="Due time, 24 hour"
                  aria-invalid={customNotice?.kind === 'error' || undefined}
                  className="h-11 w-24 pl-8 text-base-input tabular-nums md:h-9 md:text-small"
                />
              </div>
              <button
                type="button"
                onClick={() => onToggleCustomDue(false)}
                className="text-caption font-medium text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Clear
              </button>
              {customNotice && (
                <span
                  role={customNotice.kind === 'error' ? 'alert' : 'status'}
                  className={cn(
                    'text-caption font-medium',
                    customNotice.kind === 'error' ? 'text-error' : 'text-warning',
                  )}
                >
                  {customNotice.text}
                </span>
              )}
            </div>
          )}
        </section>

        <section
          aria-label="Bill to"
          className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-y border-divider py-2.5"
        >
          <span className="text-body font-semibold text-foreground">Bill to</span>
          <SegmentedControl
            value={values.accountType}
            onValueChange={(val) => onAccountTypeChange(val as AccountType)}
            aria-label="Bill to"
          >
            <SegmentedControlItem value="ONLINE">Online customer</SegmentedControlItem>
            <SegmentedControlItem value="CORPORATE">Corporate account</SegmentedControlItem>
          </SegmentedControl>

          {values.accountType === 'CORPORATE' && (
            <div className="w-56">
              <Select
                value={values.corporationId || undefined}
                onValueChange={onCorporationChange}
              >
                <SelectTrigger
                  aria-label="Corporation"
                  aria-invalid={showCorpError || undefined}
                  className="w-full"
                >
                  <SelectValue placeholder="Choose the corporation" />
                </SelectTrigger>
                <SelectContent align="start">
                  {corporations.map((corp) => (
                    <SelectItem key={corp.id} value={corp.id}>
                      {corp.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {corporationsRead.failed && (
                <ListError message="The corporations didn’t load." onRetry={corporationsRead.retry} />
              )}
            </div>
          )}

          <p className={cn('text-caption', showCorpError ? 'font-medium text-error' : 'text-muted-foreground')}>
            {showCorpError
              ? validation.corporationError
              : values.accountType === 'CORPORATE'
                ? 'The corporation pays. Our mechanics still do the work.'
                : 'The customer pays online.'}
          </p>
        </section>

        {options.canAssign && (
          <section aria-label="Who" className="flex min-h-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <h3 className="text-body font-semibold text-foreground">Who</h3>
              <p className="flex-1 text-caption text-muted-foreground">
                {ticketSystems.length > 0
                  ? 'Optional. Available first, then most fixes in these systems, then fewest open jobs.'
                  : 'Optional. Available first, then fewest open jobs. Fixes show once the issues have a system.'}
              </p>
              {garageName && <span className="text-caption font-medium text-muted-strong">{garageName}</span>}
            </div>

            {droppedMechanicNote && (
              <div
                role="status"
                className="rounded-lg bg-warning-bg px-3 py-1.5 text-caption text-warning"
              >
                {droppedMechanicNote}
              </div>
            )}

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-card-edge bg-card">
              <div className="shrink-0 border-b border-divider px-3.5 py-2">
                <Input
                  type="search"
                  aria-label="Search mechanics"
                  placeholder="Search by name or email to find mechanics from other garages"
                  value={mechanicSearch}
                  maxLength={100}
                  onChange={(event) => onMechanicSearch(event.target.value)}
                />
              </div>
              <div className="hidden shrink-0 items-center gap-3 border-b border-divider bg-table-head px-3.5 py-2 text-label md:grid new-ticket-mech-cols">
                <span />
                <span>Mechanic</span>
                <span>Right now</span>
                <span className="text-right">Open jobs</span>
                <span>Fixes in 90 days</span>
              </div>

              <div role="group" aria-label="Mechanics" className="min-h-0 flex-1 overflow-y-auto">
                {assigneesRead.failed && (
                  <div className="px-4 py-3">
                    <ListError message="The mechanics didn’t load." onRetry={assigneesRead.retry} />
                  </div>
                )}
                {assigneesRead.loading ? (
                  <p className="px-4 py-8 text-center text-small text-muted-foreground">Loading mechanics…</p>
                ) : listedAssignees.length === 0 && assigneesRead.failed ? null : listedAssignees.length === 0 ? (
                  <p className="px-4 py-8 text-center text-small text-muted-foreground">
                    {mechanicSearch.trim()
                      ? 'No mechanic matches.'
                      : garageName
                        ? `No assignable mechanics listed for ${garageName}.`
                        : 'Choose a garage on step 1 to see its mechanics.'}
                  </p>
                ) : (
                  listedAssignees.map((mechanic) => {
                    const checked = values.mechanicIds.includes(mechanic.id);
                    const isComeback = comebackIds.has(mechanic.id);
                    const showBestFit =
                      checked &&
                      !values.mechanicsTouched &&
                      !isComeback;
                    const fixesText =
                      ticketSystems.length > 0
                        ? ticketSystems
                            .map((sys) => {
                              const found = mechanic.fixes90.find((f) => f.categoryId === sys.id);
                              return `${shortSystemLabel(sys.name)} ${found?.count ?? 0}`;
                            })
                            .join(', ')
                        : null;

                    return (
                      <button
                        key={mechanic.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() => onToggleMechanic(mechanic.id)}
                        className={cn(
                          'grid min-h-11 w-full grid-cols-1 gap-x-3 gap-y-1 border-b border-divider px-3.5 py-2 text-left transition-colors outline-none last:border-b-0 md:items-center new-ticket-mech-cols',
                          'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                          checked ? 'bg-info-bg' : 'bg-card hover:bg-background',
                        )}
                      >
                        <div className="flex items-center gap-3 md:contents">
                          <span
                            aria-hidden="true"
                            className={cn(
                              'inline-flex size-4.5 shrink-0 items-center justify-center rounded-sm border transition-colors',
                              checked
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-input bg-card',
                            )}
                          >
                            {checked && <Check className="size-3.5" strokeWidth={3} />}
                          </span>

                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span className="min-w-0 truncate text-small font-medium text-foreground">{mechanic.name}</span>
                            {!ownIds.has(mechanic.id) && mechanic.homeGarage && (
                              <span className="inline-flex items-center rounded-pill bg-pill-neutral-bg px-1.5 py-0.5 text-caption font-medium text-muted-strong">
                                from {mechanic.homeGarage.name}
                              </span>
                            )}
                            {mechanic.email && (
                              <span className="order-last basis-full truncate text-caption text-muted-foreground">{mechanic.email}</span>
                            )}
                            {showBestFit && (
                              <span className="inline-flex items-center rounded-pill bg-success-bg px-1.5 py-0.5 text-caption font-semibold text-success">
                                Best fit
                              </span>
                            )}
                            {isComeback && (
                              <span className="basis-full text-caption font-medium text-error">
                                Did the fix that came back
                              </span>
                            )}
                          </div>

                          <div className="shrink-0 md:block">
                            {mechanic.rightNow.state === 'ON_TICKET' && mechanic.rightNow.plate ? (
                              <span className="inline-flex items-center rounded-pill bg-pill-neutral-bg px-2 py-0.5 text-caption font-medium text-muted-strong tabular-nums">
                                On {mechanic.rightNow.plate}
                              </span>
                            ) : (
                              <span className="text-caption font-medium text-success">Available</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pl-7.5 text-caption text-muted-strong md:contents">
                          <span className="tabular-nums md:text-right md:text-small">
                            <span className="text-muted-foreground md:hidden">Open jobs: </span>
                            {mechanic.openJobs.length}
                          </span>
                          <span className="truncate text-caption text-muted-strong tabular-nums">
                            {fixesText ?? <span className="text-muted-foreground">—</span>}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}
      </div>

      <div className="flex min-h-0 flex-col gap-3">
        <section
          aria-label="When it is due"
          className="flex shrink-0 flex-col gap-1.5 rounded-xl bg-muted p-4"
        >
          <div className="text-caption font-medium text-muted-foreground">When it is due</div>
          <div className="text-title text-foreground tabular-nums">
            {activeDueAt ? formatNearDateTime(activeDueAt, now) : '—'}
          </div>
          <div className="text-small text-muted-foreground">
            {dueDeltaMs === null
              ? 'Pick a day and time'
              : dueDeltaMs <= 0
                ? 'Time is in the past, custom date'
                : `In ${formatHorizonSpan(dueDeltaMs)}, ${isCustom ? 'custom date' : `${PRIORITY_LABELS[values.priority]} priority`}`}
          </div>

          <div className="mt-1.5 flex items-start gap-2 border-t border-border pt-2.5 text-small text-muted-strong">
            <Wrench aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {anyIssueMissingSystem ? (
              <span className="text-muted-foreground">Work time shows once the issues have a system</span>
            ) : workHours > 0 ? (
              <span>
                About <strong className="font-semibold text-foreground">{formatHours(workHours)}</strong> of work,
                ready{' '}
                <strong className="font-semibold text-foreground tabular-nums">
                  {formatNearDateTime(readyAt, now)}
                </strong>
                {earliestStart.getTime() > now.getTime() && (
                  <span className="tabular-nums">, starting {formatNearDateTime(earliestStart, now)}</span>
                )}
                {readyAfterDue && (
                  <span className="font-medium text-warning"> after the due date</span>
                )}
              </span>
            ) : (
              <span className="text-muted-foreground">No work time estimate for these issues</span>
            )}
          </div>

          <div className="flex items-start gap-2 text-small text-muted-strong">
            <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            {!truck ? (
              <span className="text-muted-foreground">Pick a truck to see its BMS trips</span>
            ) : !tripsAvailable ? (
              <span className="text-muted-foreground">BMS trips unavailable</span>
            ) : nextTripAt ? (
              <span>
                BMS trip{' '}
                <strong className="font-semibold text-foreground tabular-nums">
                  {formatNearDateTime(nextTripAt, now)}
                </strong>
              </span>
            ) : (
              <span>No upcoming BMS trip</span>
            )}
          </div>

          {nextTripAt && !anyIssueMissingSystem && workHours > 0 && (
            <div className="pl-6 text-small">
              {readyBeforeTrip ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-success">
                  <Check aria-hidden="true" className="size-4 shrink-0" />
                  <span>Ready {formatHorizonSpan(nextTripAt.getTime() - readyAt.getTime())} before the trip leaves</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-warning">
                  <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
                  <span>Not ready before the trip leaves</span>
                </span>
              )}
            </div>
          )}
        </section>

        {options.canAssign && (
          <aside
            aria-label="Selected mechanics"
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl bg-muted p-4"
          >
            {selectedAssignees.length === 0 ? (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-heading text-foreground">No one assigned</span>
                  <span className="text-caption text-muted-foreground">Optional</span>
                </div>
                <p className="text-caption text-muted-foreground">
                  The ticket starts as Open and waits in {garageName || 'the garage'}’s unassigned list until someone
                  takes it.
                </p>
              </>
            ) : selectedAssignees.length === 1 ? (
              (() => {
                const m = selectedAssignees[0];
                const dueBeforeCount = m.openJobs.filter(
                  (j) => dueMs !== null && j.dueAt && Date.parse(j.dueAt) < dueMs,
                ).length;
                const matchingFixes = m.latestFixes.filter((f) => ticketCategoryIds.includes(f.categoryId));
                const systemsHeading = `Latest ${ticketSystems.map((s) => s.name.toLowerCase()).join(' and ')} fixes`;

                return (
                  <>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-heading text-foreground">{m.name}</span>
                      {m.rightNow.state === 'ON_TICKET' && m.rightNow.plate ? (
                        <span className="text-caption text-muted-foreground">On {m.rightNow.plate} now</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-caption font-medium text-success">
                          <Check aria-hidden="true" className="size-3.5" />
                          Available
                        </span>
                      )}
                    </div>

                    {m.openJobs.length > 0 ? (
                      <div className="rounded-lg border border-card-edge bg-card p-3">
                        <div className="flex items-baseline gap-1.5 text-small text-muted-strong">
                          <strong className="text-heading font-semibold text-foreground tabular-nums">
                            {m.openJobs.length}
                          </strong>
                          <span>
                            open job{m.openJobs.length === 1 ? '' : 's'}
                            {dueMs === null ? '' : ', '}
                            {dueMs === null ? null : dueBeforeCount > 0 ? (
                              <>
                                <strong className="font-semibold text-foreground tabular-nums">{dueBeforeCount}</strong>{' '}
                                due before this ticket
                              </>
                            ) : (
                              'none due before this ticket'
                            )}
                          </span>
                        </div>
                        <p className="mt-0.5 text-caption text-muted-foreground">
                          {shiftSummary.shiftOver
                            ? `Shift ended ${shiftSummary.shiftEndLabel} today.`
                            : `Shift ends ${shiftSummary.shiftEndLabel} today.`}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-card-edge bg-card p-3">
                        <div
                          className={cn(
                            'text-body font-semibold',
                            shiftSummary.shiftOver ? 'text-warning' : 'text-success',
                          )}
                        >
                          {shiftSummary.headline}
                        </div>
                        <p className="mt-0.5 text-caption text-muted-foreground">{shiftSummary.detail}</p>
                      </div>
                    )}

                    {m.openJobs.length > 0 && (
                      <section className="flex flex-col gap-1.5 border-t border-border pt-2.5">
                        <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                          <Wrench aria-hidden="true" className="size-4 text-muted-foreground" />
                          <span>Open jobs</span>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {m.openJobs.map((job) => {
                            const isBefore = Boolean(dueMs !== null && job.dueAt && Date.parse(job.dueAt) < dueMs);
                            return (
                              <div
                                key={job.repairNumber}
                                className="grid items-baseline gap-x-2 text-caption new-ticket-open-job-cols"
                              >
                                <PlateText plate={job.plate} className="text-caption" />
                                <span className={cn('truncate text-foreground', isBefore && 'font-semibold')}>
                                  {job.work}
                                </span>
                                <span
                                  className={cn(
                                    'whitespace-nowrap tabular-nums',
                                    isBefore ? 'font-semibold text-foreground' : 'text-muted-foreground',
                                  )}
                                >
                                  {job.dueAt ? formatNearDateTime(job.dueAt, now) : 'No due'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {matchingFixes.length > 0 && (
                      <section className="flex flex-col gap-1.5 border-t border-border pt-2.5">
                        <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                          <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" />
                          <span>{systemsHeading}</span>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {matchingFixes.slice(0, 2).map((fix, idx) => (
                            <div key={idx} className="flex items-baseline justify-between gap-2 text-small">
                              <span className="truncate text-foreground">{fix.work}</span>
                              <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                                {formatShortDate(fix.closedAt, now)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {truck && (
                      <div className="flex items-start gap-2 border-t border-border pt-2.5 text-caption text-muted-foreground">
                        <History aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                        <span>
                          {m.lastOnTruck
                            ? `Worked on ${truck.plateNumber} before: ${m.lastOnTruck.work.toLowerCase()}, ${formatShortDate(m.lastOnTruck.closedAt, now)}`
                            : `Has not worked on ${truck.plateNumber} before`}
                        </span>
                      </div>
                    )}
                  </>
                );
              })()
            ) : (
              <>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-heading text-foreground">{selectedAssignees.length} mechanics</span>
                  {earliestStart.getTime() > now.getTime() ? (
                    <span className="text-caption text-muted-foreground tabular-nums">
                      Can start {formatNearDateTime(earliestStart, now)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-caption font-medium text-success">
                      <Check aria-hidden="true" className="size-3.5" />
                      Can start now
                    </span>
                  )}
                </div>

                <div className="overflow-hidden rounded-lg border border-card-edge bg-card">
                  <div className="grid items-center gap-2 border-b border-divider bg-table-head px-2.5 py-1.5 text-caption font-medium text-muted-foreground new-ticket-cmp-cols">
                    <span>Mechanic</span>
                    <span>Free from</span>
                    <span className="text-right" title="Their open jobs due before this ticket">
                      Due before
                    </span>
                  </div>
                  {selectedAssignees.map((m) => {
                    const freeAt = mechanicFreeFrom(m, now);
                    const isFreeNow = freeAt.getTime() <= now.getTime();
                    const dueBefore =
                      dueMs === null
                        ? null
                        : m.openJobs.filter((j) => j.dueAt && Date.parse(j.dueAt) < dueMs).length;
                    return (
                      <div
                        key={m.id}
                        className="grid items-center gap-2 border-t border-divider px-2.5 py-1.5 text-caption first:border-t-0 new-ticket-cmp-cols"
                      >
                        <span className="truncate font-semibold text-foreground">{m.name}</span>
                        <span className={cn('tabular-nums', isFreeNow ? 'font-medium text-success' : 'text-muted-strong')}>
                          {isFreeNow ? 'Now' : formatNearDateTime(freeAt, now)}
                        </span>
                        <span
                          className={cn(
                            'text-right text-small tabular-nums',
                            dueBefore ? 'font-semibold text-foreground' : 'text-muted-foreground',
                          )}
                        >
                          {dueBefore ?? '—'}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <section className="flex flex-col gap-1.5 border-t border-border pt-2.5">
                  <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
                    <Wrench aria-hidden="true" className="size-4 text-muted-foreground" />
                    <span>Their open jobs, soonest first</span>
                  </div>
                  {mergedJobs.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      {mergedJobs.slice(0, 3).map((job, idx) => {
                        const isBefore = Boolean(dueMs !== null && job.dueAt && job.dueMs < dueMs);
                        return (
                          <div
                            key={`${job.mechanicFirstName}-${job.plate}-${idx}`}
                            title={job.plate}
                            className="grid items-baseline gap-x-2 text-caption new-ticket-merged-job-cols"
                          >
                            <span className="truncate text-muted-foreground">{job.mechanicFirstName}</span>
                            <span className={cn('truncate text-foreground', isBefore && 'font-semibold')}>
                              {job.work}
                            </span>
                            <span
                              className={cn(
                                'whitespace-nowrap tabular-nums',
                                isBefore ? 'font-semibold text-foreground' : 'text-muted-foreground',
                              )}
                            >
                              {job.dueAt ? formatNearDateTime(job.dueAt, now) : 'No due'}
                            </span>
                          </div>
                        );
                      })}
                      {mergedJobs.length > 3 && (
                        <p className="text-caption text-muted-foreground">
                          {mergedJobs.length - 3} more after these
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-small text-muted-foreground">No open jobs</p>
                  )}
                </section>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
