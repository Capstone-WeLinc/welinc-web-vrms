import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { PlateText } from '@/components/shared/PlateText';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { useToast } from '@/context/toast';
import { useGaragePicker } from '@/features/garages/useGaragePicker';
import { useAuthStore } from '@/store/authStore';
import { useModuleOn } from '@/lib/permissions/usePermissions';
import { cn } from '@/lib/utils';
import type { AccountType, PriorityLevel } from '@/types';
import { referralLabel } from '@/lib/api/referralsApi';
import { formatClockTime, formatHours, formatIsoDate, formatNearDateTime } from '@/lib/utils/format';
import { computeDueAt } from '../lib/computeDueAt';
import { findingDescription, referralBlocker } from '../lib/referralPrefill';
import { MAX_ISSUES } from '../lib/repairFormSchema';
import {
  clearNewTicketDraft,
  hasDraftContent,
  loadNewTicketDraft,
  saveNewTicketDraft,
  type StoredNewTicketDraft,
} from './draftStore';
import { buildNewTicketFixtures, rootCauseForGuide } from './fixtures';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  buildCreatePayload,
  comebackMechanicIds,
  createEmptyIssue,
  createInitialFormState,
  customDueToDate,
  droppedMechanicsNote,
  issuesToDueInputs,
  rankAssignees,
  resolveHighlight,
  shownMechanicIds,
  topBarGarageDefault,
  toManilaDayAndTime,
  totalWorkHours,
  validateNewTicket,
  visibleTrucks,
} from './logic';
import { Step1Truck } from './Step1Truck';
import { Step2Issues } from './Step2Issues';
import { Step3BillingWhenWho } from './Step3BillingWhenWho';
import { useNewTicketData } from './useNewTicketData';
import type {
  CommonIssueItem,
  GuideMatchItem,
  NewTicketCreatePayload,
  NewTicketFormState,
  NewTicketIssueDraft,
  NewTicketStep,
  NewTicketTruck,
} from './types';

interface InitialBootstrap {
  step: NewTicketStep;
  values: NewTicketFormState;
  seen: Record<NewTicketStep, boolean>;
  openedFromTruckPlate: string | null;
  referralWorkOrder: string | null;
  referralBlockerNote: string | null;
  /** The referral the ticket answers, null when the link's referral can't be used. */
  referralId: string | null;
}

function resolveInitialState(
  now: Date,
  topBarGarageId: string | undefined,
  topBarGarageLabel: string,
  topBarMode: 'none' | 'single' | 'menu',
  truckParam: string | null,
  referralParam: string | null,
): InitialBootstrap {
  const bundle = buildNewTicketFixtures(now);
  const defaultGarageId = topBarGarageDefault(bundle.garages, {
    mode: topBarMode,
    garageId: topBarGarageId,
    label: topBarGarageLabel,
  });
  const blank = {
    step: 1 as const,
    values: createInitialFormState(defaultGarageId),
    seen: { 1: true, 2: false, 3: false },
    openedFromTruckPlate: null,
    referralWorkOrder: null,
    referralBlockerNote: null,
    referralId: null,
  };

  // AC-5: ?referral=<id> prefills truck, garage, odometer and findings, starts on step 2 (driver optional).
  if (referralParam) {
    const ref = bundle.referrals[referralParam];
    if (ref) {
      const refTruck =
        bundle.trucks.find((t) => t.id === ref.vehicle.id || t.plateNumber === ref.vehicle.plateNumber) ?? null;
      const inRepair = Boolean(refTruck?.openTicket || ref.vehicle.openTicket);
      const blocker = referralBlocker(ref);
      // Already answered, or the truck is gone: start a plain ticket and say why
      if (ref.status !== 'WAITING' || !ref.vehicle.isActive) {
        return { ...blank, referralBlockerNote: blocker };
      }
      const issues: NewTicketIssueDraft[] =
        ref.findings.length > 0
          ? ref.findings.map((f) => ({
              ...createEmptyIssue(),
              description: findingDescription(f),
            }))
          : [createEmptyIssue()];
      return {
        step: inRepair ? 1 : 2,
        values: {
          ...createInitialFormState(ref.vehicle.garage?.id ?? refTruck?.homeGarage?.id ?? defaultGarageId),
          vehicleId: refTruck?.id ?? '',
          odometerReading: String(ref.odometerReading),
          issues,
        },
        seen: { 1: true, 2: !inRepair, 3: false },
        openedFromTruckPlate: null,
        referralWorkOrder: referralLabel(ref),
        referralBlockerNote: inRepair
          ? (blocker ?? 'This truck already has an open ticket. Add the findings there instead.')
          : null,
        referralId: ref.id,
      };
    }
  }

  // AC-5: ?truck=<vehicleId> prefills the truck, its home garage and last driver, starts on step 2.
  if (truckParam) {
    const matched = bundle.trucks.find(
      (t) => t.id === truckParam || t.plateNumber.toLowerCase() === truckParam.toLowerCase(),
    );
    if (matched) {
      const summary = bundle.summariesByVehicleId[matched.id];
      const inRepair = Boolean(matched.openTicket);
      return {
        step: inRepair ? 1 : 2,
        values: {
          ...createInitialFormState(matched.homeGarage?.id ?? defaultGarageId),
          vehicleId: matched.id,
          // Spec 0029 AC-31: an empty reading starts at VMMS's
          odometerReading: !inRepair && summary?.vmmsOdometer ? String(summary.vmmsOdometer) : '',
          driverId: summary?.lastDriver?.id ?? '',
          driverLabel: summary?.lastDriver?.name ?? '',
        },
        seen: { 1: true, 2: !inRepair, 3: false },
        openedFromTruckPlate: matched.plateNumber,
        referralWorkOrder: null,
        referralBlockerNote: null,
        referralId: null,
      };
    }
  }

  return blank;
}

interface CreatedReceipt {
  repairNumber: string;
  plate: string;
  model: string;
  garageName: string;
  dueLabel: string;
  mechanicNames: string[];
  billingLabel: string;
  payload: NewTicketCreatePayload;
}

export function NewTicketPage() {
  const [searchParams] = useSearchParams();
  const truckParam = searchParams.get('truck');
  const referralParam = searchParams.get('referral');

  const { showToast } = useToast();
  const user = useAuthStore((s) => s.user);
  const garagePicker = useGaragePicker();
  const userId = user?.id ?? 'local-user';
  const reporter = user?.name?.trim() || user?.email || 'Garage Admin';

  const knowledgeOn = useModuleOn('knowledge');
  // Fixtures and the "reported at" line stay at the opening time; due dates follow the clock
  const [openedAt] = useState(() => new Date());
  const [now, setNow] = useState(openedAt);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const initial = useMemo(
    () =>
      resolveInitialState(
        openedAt,
        garagePicker.garageId,
        garagePicker.label,
        garagePicker.mode,
        truckParam,
        referralParam,
      ),
    // Initialized once on mount for the opened route params
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [step, setStep] = useState<NewTicketStep>(initial.step);
  const [values, setValues] = useState<NewTicketFormState>(initial.values);
  const [seen, setSeen] = useState<Record<NewTicketStep, boolean>>(initial.seen);
  const [openIssueIndex, setOpenIssueIndex] = useState(0);
  const [highlightedVehicleId, setHighlightedVehicleId] = useState<string | null>(null);
  const [driverQuery, setDriverQuery] = useState('');
  const [truckSearch, setTruckSearch] = useState('');
  const [jumpConfirmed, setJumpConfirmed] = useState(false);
  /** True once the user changes something; only then is the draft written. */
  const [isDirty, setIsDirty] = useState(false);
  const editValues = useCallback((update: (prev: NewTicketFormState) => NewTicketFormState) => {
    setIsDirty(true);
    setValues(update);
  }, []);
  const [needBanner, setNeedBanner] = useState<string | null>(null);
  const [restoreNote, setRestoreNote] = useState<string | null>(null);
  const [droppedMechanicNote, setDroppedMechanicNote] = useState<string | null>(null);
  const [jumpDialogOpen, setJumpDialogOpen] = useState(false);
  const [receipt, setReceipt] = useState<CreatedReceipt | null>(null);

  // AC-18: check for an existing browser draft for this user (<= 7 days old).
  const [pendingDraft, setPendingDraft] = useState<StoredNewTicketDraft | null>(() => {
    if (truckParam || referralParam) return null;
    return loadNewTicketDraft(userId, openedAt.getTime());
  });
  const [draftOwner, setDraftOwner] = useState(userId);
  if (draftOwner !== userId) {
    setDraftOwner(userId);
    setPendingDraft(loadNewTicketDraft(userId, now.getTime()));
    setIsDirty(false);
  }

  // AC-1: the form follows the top bar's garage until a garage or truck is chosen on the form
  const topBarKey = `${garagePicker.mode}|${garagePicker.garageId ?? ''}|${garagePicker.label}`;
  const [seenTopBarKey, setSeenTopBarKey] = useState(topBarKey);
  const [garageTouched, setGarageTouched] = useState(() =>
    Boolean(initial.openedFromTruckPlate || initial.referralId),
  );

  const activeCategoryIds = useMemo(
    () => [...new Set(values.issues.map((i) => i.categoryId).filter(Boolean))],
    [values.issues],
  );
  const safeIssueIndex = Math.min(openIssueIndex, Math.max(0, values.issues.length - 1));
  const currentOpenIssue = values.issues[safeIssueIndex];

  const data = useNewTicketData({
    now: openedAt,
    garageId: values.garageId,
    previewVehicleId: highlightedVehicleId ?? (values.vehicleId || null),
    selectedVehicleId: values.vehicleId || null,
    categoryIds: activeCategoryIds,
    openIssueQuery: currentOpenIssue?.description ?? '',
    openIssueCategoryId: currentOpenIssue?.categoryId ?? '',
    driverQuery,
    referralId: initial.referralId,
  });

  if (seenTopBarKey !== topBarKey) {
    setSeenTopBarKey(topBarKey);
    if (!garageTouched && !values.vehicleId) {
      const garageId = topBarGarageDefault(data.garages, garagePicker);
      setValues((prev) => ({ ...prev, garageId }));
      setHighlightedVehicleId(null);
    }
  }

  const shownTruckId = useMemo(
    () =>
      resolveHighlight(
        visibleTrucks(data.trucks, truckSearch, values.garageId).ordered,
        highlightedVehicleId,
        values.vehicleId,
        truckSearch,
      ),
    [data.trucks, highlightedVehicleId, truckSearch, values.garageId, values.vehicleId],
  );

  const effectivePreviewId = shownTruckId;
  const effectivePreviewSummary = useMemo(() => {
    if (!effectivePreviewId) return null;
    if (data.previewSummary?.id === effectivePreviewId) return data.previewSummary;
    const bundle = buildNewTicketFixtures(openedAt);
    return bundle.summariesByVehicleId[effectivePreviewId] ?? null;
  }, [data.previewSummary, effectivePreviewId, openedAt]);

  const selectedTruck = useMemo(
    () => data.trucks.find((t) => t.id === values.vehicleId) ?? null,
    [data.trucks, values.vehicleId],
  );
  const selectedGarage = useMemo(
    () => data.garages.find((g) => g.id === values.garageId) ?? null,
    [data.garages, values.garageId],
  );

  const categoriesById = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const entriesById = useMemo(() => new Map(data.entries.map((e) => [e.id, e])), [data.entries]);

  // Live spec 0030 due date calculations for all four priorities
  const dueInputs = useMemo(
    () => issuesToDueInputs(values.issues, entriesById, categoriesById),
    [categoriesById, entriesById, values.issues],
  );
  const workHours = useMemo(
    () => totalWorkHours(values.issues, entriesById, categoriesById, data.options.maxIssueHours, knowledgeOn),
    [categoriesById, data.options.maxIssueHours, entriesById, knowledgeOn, values.issues],
  );

  const priorityDues = useMemo<Record<PriorityLevel, Date>>(() => {
    const map = {} as Record<PriorityLevel, Date>;
    for (const level of PRIORITY_ORDER) {
      const res = computeDueAt({
        priority: level,
        issues: dueInputs,
        settings: {
          priorityHours: data.options.priorityHours,
          maxIssueHours: data.options.maxIssueHours,
          knowledgeEnabled: knowledgeOn,
        },
        now,
      });
      map[level] = new Date(res.dueAt);
    }
    return map;
  }, [data.options.maxIssueHours, data.options.priorityHours, dueInputs, knowledgeOn, now]);

  // Null while a custom date is half typed: the priority's date must not pose as it
  const isCustomActive = values.dueMode === 'custom' && data.options.canSetDueDate;
  const activeDueAt = isCustomActive
    ? customDueToDate(values.customDay, values.customTime)
    : priorityDues[values.priority];
  const dueText = activeDueAt ? formatNearDateTime(activeDueAt, now) : null;

  // AC-15: ranked mechanics, comeback exclusion, and Best fit auto-selection until user touches the list.
  const rankedAssignees = useMemo(
    () => rankAssignees(data.assignees, activeCategoryIds),
    [activeCategoryIds, data.assignees],
  );
  const comebackIds = useMemo(
    () => comebackMechanicIds(data.selectedSummary, activeCategoryIds),
    [activeCategoryIds, data.selectedSummary],
  );
  const effectiveMechanicIds = useMemo(
    () =>
      shownMechanicIds(
        { mechanicIds: values.mechanicIds, mechanicsTouched: values.mechanicsTouched },
        rankedAssignees,
        comebackIds,
        data.options.canAssign,
      ),
    [comebackIds, data.options.canAssign, rankedAssignees, values.mechanicIds, values.mechanicsTouched],
  );

  const effectiveValues = useMemo<NewTicketFormState>(
    () => ({ ...values, mechanicIds: effectiveMechanicIds }),
    [effectiveMechanicIds, values],
  );

  const driverOptional = Boolean(initial.referralId && data.referral);

  const validateAt = useCallback(
    (at: Date) =>
      validateNewTicket(effectiveValues, {
        truck: selectedTruck,
        summary: data.selectedSummary,
        options: data.options,
        now: at,
        driverOptional,
      }),
    [data.options, data.selectedSummary, driverOptional, effectiveValues, selectedTruck],
  );
  const validation = useMemo(() => validateAt(now), [now, validateAt]);

  // AC-15: a tick on someone no longer listed (garage changed, draft restored) goes, with a note
  if (data.options.canAssign && values.mechanicsTouched && !receipt) {
    const listed = new Set(data.assignees.map((m) => m.id));
    const gone = values.mechanicIds.filter((id) => !listed.has(id));
    if (gone.length > 0) {
      setDroppedMechanicNote(droppedMechanicsNote(gone, data.mechanicNames, selectedGarage?.name));
      setValues((prev) => ({ ...prev, mechanicIds: prev.mechanicIds.filter((id) => listed.has(id)) }));
    }
  }

  // Typing a new ticket answers the restore offer
  if (pendingDraft && isDirty && hasDraftContent(effectiveValues)) {
    setPendingDraft(null);
  }

  // AC-18: the draft is written only after the user changes something, so opening a truck's or a
  // referral's link never overwrites a saved one.
  useEffect(() => {
    if (!user?.id || receipt || pendingDraft || !isDirty) return;
    if (hasDraftContent(effectiveValues)) saveNewTicketDraft(userId, step, effectiveValues, Date.now());
    else clearNewTicketDraft(userId);
  }, [effectiveValues, isDirty, pendingDraft, receipt, step, user?.id, userId]);

  const goToStep = useCallback((next: NewTicketStep) => {
    setStep(next);
    setSeen((prev) => ({ ...prev, [next]: true }));
  }, []);

  const handleGarageChange = useCallback(
    (nextGarageId: string) => {
      setNeedBanner(null);
      setDroppedMechanicNote(null);
      setGarageTouched(true);
      setHighlightedVehicleId(null);
      editValues((prev) => ({ ...prev, garageId: nextGarageId }));
    },
    [editValues],
  );

  const handlePickTruck = useCallback(
    (truck: NewTicketTruck) => {
      setNeedBanner(null);
      setRestoreNote(null);
      setHighlightedVehicleId(truck.id);
      const bundle = buildNewTicketFixtures(openedAt);
      const summary = bundle.summariesByVehicleId[truck.id];
      editValues((prev) => {
        const isSameTruck = prev.vehicleId === truck.id;
        return {
          ...prev,
          garageId: prev.garageId || truck.homeGarage?.id || '',
          vehicleId: truck.id,
          odometerReading: isSameTruck ? prev.odometerReading : '',
          addingDriver: isSameTruck ? prev.addingDriver : false,
          driverId: isSameTruck
            ? prev.driverId
            : driverOptional
              ? ''
              : (summary?.lastDriver?.id ?? ''),
          driverLabel: isSameTruck
            ? prev.driverLabel
            : driverOptional
              ? ''
              : (summary?.lastDriver?.name ?? ''),
          newDriverName: isSameTruck ? prev.newDriverName : '',
          newDriverLicense: isSameTruck ? prev.newDriverLicense : '',
        };
      });
    },
    [driverOptional, editValues, openedAt],
  );

  const handleSearchChange = useCallback((search: string) => {
    setTruckSearch(search);
    setHighlightedVehicleId(null);
  }, []);

  const handleUpdateIssue = useCallback(
    (index: number, patch: Partial<NewTicketIssueDraft>) => {
      setNeedBanner(null);
      editValues((prev) => ({
        ...prev,
        issues: prev.issues.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
      }));
    },
    [editValues],
  );

  // The next list and the row to open are worked out here, so no updater has a side effect
  const handleAddIssue = useCallback(() => {
    if (values.issues.length >= MAX_ISSUES) return;
    const next = [...values.issues, createEmptyIssue()];
    editValues((prev) => ({ ...prev, issues: next }));
    setOpenIssueIndex(next.length - 1);
  }, [editValues, values.issues]);

  const handleRemoveIssue = useCallback(
    (index: number) => {
      if (values.issues.length <= 1) return;
      const next = values.issues.filter((_, idx) => idx !== index);
      editValues((prev) => ({ ...prev, issues: next }));
      setOpenIssueIndex((cur) => Math.min(cur, next.length - 1));
    },
    [editValues, values.issues],
  );

  const handleApplyGuide = useCallback(
    (index: number, guide: GuideMatchItem) => {
      handleUpdateIssue(index, {
        knowledgeEntryId: guide.id,
        categoryId: guide.categoryId,
        rootCause: guide.rootCause,
      });
    },
    [handleUpdateIssue],
  );

  const handleUnlinkGuide = useCallback(
    (index: number) => handleUpdateIssue(index, { knowledgeEntryId: '' }),
    [handleUpdateIssue],
  );

  const handlePickCommonChip = useCallback(
    (chip: CommonIssueItem) => {
      const entry = entriesById.get(chip.knowledgeEntryId);
      const cat = categoriesById.get(chip.categoryId);
      const patch = {
        description: entry?.descriptionTemplate || chip.name,
        knowledgeEntryId: chip.knowledgeEntryId,
        categoryId: chip.categoryId,
        rootCause: rootCauseForGuide(chip.knowledgeEntryId, cat?.name ?? ''),
      };
      const emptyIdx = values.issues.findIndex(
        (i) => !i.description.trim() && !i.knowledgeEntryId && !i.categoryId,
      );
      if (emptyIdx >= 0) {
        handleUpdateIssue(emptyIdx, patch);
        setOpenIssueIndex(emptyIdx);
        return;
      }
      if (values.issues.length >= MAX_ISSUES) return;
      const next = [...values.issues, { ...createEmptyIssue(), ...patch }];
      setNeedBanner(null);
      editValues((prev) => ({ ...prev, issues: next }));
      setOpenIssueIndex(next.length - 1);
    },
    [categoriesById, editValues, entriesById, handleUpdateIssue, values.issues],
  );

  const handleToggleCustomDue = useCallback(
    (enable: boolean) => {
      setNeedBanner(null);
      editValues((prev) => {
        if (!enable) return { ...prev, dueMode: 'priority' };
        const fallback = toManilaDayAndTime(priorityDues[prev.priority]);
        return {
          ...prev,
          dueMode: 'custom',
          customDay: prev.customDay || fallback.day,
          customTime: prev.customTime || fallback.time,
        };
      });
    },
    [editValues, priorityDues],
  );

  const handleToggleMechanic = useCallback(
    (mechanicId: string) => {
      setDroppedMechanicNote(null);
      editValues((prev) => {
        const base = prev.mechanicsTouched ? prev.mechanicIds : effectiveMechanicIds;
        const exists = base.includes(mechanicId);
        const next = exists ? base.filter((id) => id !== mechanicId) : [...base, mechanicId];
        return { ...prev, mechanicIds: next, mechanicsTouched: true };
      });
    },
    [editValues, effectiveMechanicIds],
  );

  // AC-18: restore draft and re-check truck open status, custom due date in past, and mechanic list.
  const handleRestoreDraft = useCallback(() => {
    if (!pendingDraft) return;
    const bundle = buildNewTicketFixtures(openedAt);
    const notes: string[] = [];
    const nextValues: NewTicketFormState = {
      ...createInitialFormState(pendingDraft.values.garageId),
      ...pendingDraft.values,
      issues:
        pendingDraft.values.issues?.length > 0
          ? pendingDraft.values.issues
          : [createEmptyIssue()],
    };
    let nextStep: NewTicketStep = pendingDraft.step;

    if (nextValues.vehicleId) {
      const truck = bundle.trucks.find((t) => t.id === nextValues.vehicleId);
      if (!truck) {
        nextValues.vehicleId = '';
        notes.push('The truck in your draft is no longer in the fleet list.');
        nextStep = 1;
      } else if (truck.openTicket) {
        notes.push(`${truck.plateNumber} is now in repair (${truck.openTicket.repairNumber}).`);
        nextStep = 1;
      }
    }

    if (nextValues.dueMode === 'custom') {
      const dt = customDueToDate(nextValues.customDay, nextValues.customTime);
      if (!dt || dt.getTime() <= Date.now()) {
        nextValues.dueMode = 'priority';
        nextValues.customDay = '';
        nextValues.customTime = '';
        notes.push('The custom due date from your draft had passed and was cleared.');
      }
    }

    // Ticks no longer listed are dropped by the check above, with its note
    setDroppedMechanicNote(null);
    setGarageTouched(true);
    setIsDirty(true);
    setValues(nextValues);
    setStep(nextStep);
    setSeen({ 1: true, 2: nextStep >= 2, 3: nextStep === 3 });
    setPendingDraft(null);
    setRestoreNote(notes.length > 0 ? notes.join(' ') : null);
  }, [openedAt, pendingDraft]);

  const handleDiscardDraft = useCallback(() => {
    clearNewTicketDraft(userId);
    setPendingDraft(null);
  }, [userId]);

  const finalizeFixtureCreate = useCallback(
    (confirmJump: boolean) => {
      if (!selectedTruck || !selectedGarage) return;
      const payload = buildCreatePayload(effectiveValues, {
        truck: selectedTruck,
        garageName: selectedGarage.name,
        options: data.options,
        confirmOdometerJump: confirmJump,
        referralId: initial.referralId ?? undefined,
      });

      // Fixture create: log exact POST /vrms/repairs request body and show success state without calling server.
      console.info('[new-ticket v2 fixture create]', payload);
      clearNewTicketDraft(userId);
      setPendingDraft(null);
      setJumpDialogOpen(false);
      setNeedBanner(null);

      const repairNumber = `REP-${formatIsoDate(openedAt).replace(/-/g, '')}-V2FX`;
      const pickedNames = effectiveMechanicIds
        .map((id) => rankedAssignees.find((m) => m.id === id)?.name)
        .filter((n): n is string => Boolean(n));
      const corpName = data.corporations.find((c) => c.id === effectiveValues.corporationId)?.name;

      showToast(`${repairNumber} created (fixture).`, 'success');
      setReceipt({
        repairNumber,
        plate: selectedTruck.plateNumber,
        model: [selectedTruck.make, selectedTruck.model].filter(Boolean).join(' '),
        garageName: selectedGarage.name,
        dueLabel: `${dueText ?? '—'}${isCustomActive ? ' (custom)' : ` (${PRIORITY_LABELS[effectiveValues.priority]})`}`,
        mechanicNames: pickedNames,
        billingLabel:
          effectiveValues.accountType === 'CORPORATE'
            ? `Corporate account (${corpName ?? 'Selected'})`
            : 'Online customer',
        payload,
      });
    },
    [
      dueText,
      initial.referralId,
      isCustomActive,
      data.corporations,
      data.options,
      effectiveMechanicIds,
      effectiveValues,
      openedAt,
      rankedAssignees,
      selectedGarage,
      selectedTruck,
      showToast,
      userId,
    ],
  );

  // AC-17: Create is always enabled and jumps to the first step that needs something, with a line
  // saying what. It checks against the clock at the click, not the last tick.
  const refuseCreate = useCallback((err: { step: NewTicketStep; message: string; issueIndex?: number }) => {
    setJumpDialogOpen(false);
    setNeedBanner(err.message);
    setStep(err.step);
    setSeen((prev) => ({ ...prev, 1: true, 2: prev[2] || err.step >= 2, 3: true }));
    if (err.step === 2 && typeof err.issueIndex === 'number') {
      setOpenIssueIndex(err.issueIndex);
    }
  }, []);

  const handleCreateClick = useCallback(
    (confirmedJump: boolean) => {
      const at = new Date();
      setNow(at);
      const check = validateAt(at);
      if (check.firstCreateError) {
        refuseCreate(check.firstCreateError);
        return;
      }
      if (check.odometerNeedsJumpConfirm && !confirmedJump) {
        setJumpConfirmed(false);
        setJumpDialogOpen(true);
        return;
      }
      finalizeFixtureCreate(confirmedJump);
    },
    [finalizeFixtureCreate, refuseCreate, setNow, validateAt],
  );

  const handleStartAnother = useCallback(() => {
    const fresh = createInitialFormState(selectedGarage?.id ?? data.garages[0]?.id ?? '');
    setValues(fresh);
    setIsDirty(false);
    setTruckSearch('');
    setHighlightedVehicleId(null);
    setStep(1);
    setSeen({ 1: true, 2: false, 3: false });
    setOpenIssueIndex(0);
    setNeedBanner(null);
    setRestoreNote(null);
    setDroppedMechanicNote(null);
    setReceipt(null);
  }, [data.garages, selectedGarage?.id]);

  // Step header summaries & problem marks (AC-17)
  const step1Summary = selectedTruck
    ? `${selectedTruck.plateNumber} at ${selectedGarage?.name ?? 'no garage'}`
    : selectedGarage
      ? `At ${selectedGarage.name}, no truck yet`
      : 'Not picked';
  const inRepair = Boolean(selectedTruck?.openTicket || data.selectedSummary?.openTicket);
  const step1Warn =
    inRepair
      ? 'In repair already'
      : (seen[2] || seen[3] || needBanner) && !validation.step1Ok
        ? validation.step1Problem
        : null;

  const uniqueSystemNames = activeCategoryIds
    .map((id) => categoriesById.get(id)?.name)
    .filter((n): n is string => Boolean(n));
  const step2Summary = `${values.issues.length} issue${values.issues.length === 1 ? '' : 's'}${uniqueSystemNames.length > 0 ? `, ${uniqueSystemNames.join(', ')}` : ''}`;
  const step2Warn = (seen[2] || seen[3] || needBanner) && !validation.step2Ok ? validation.step2Problem : null;

  const step3Summary = `${isCustomActive ? 'Custom date' : PRIORITY_LABELS[values.priority]}, ${dueText ? `due ${dueText}` : 'pick a day and time'}`;
  const step3Warn = (seen[3] || needBanner) && !validation.step3Ok ? validation.step3Problem : null;

  const stepMeta: { n: NewTicketStep; label: string; summary: string; warn: string | null }[] = [
    { n: 1, label: 'Truck', summary: step1Summary, warn: step1Warn },
    { n: 2, label: 'Issues', summary: step2Summary, warn: step2Warn },
    { n: 3, label: 'Billing, when and who', summary: step3Summary, warn: step3Warn },
  ];

  const pickedNames = effectiveMechanicIds
    .map((id) => rankedAssignees.find((m) => m.id === id)?.name)
    .filter((n): n is string => Boolean(n));
  const whoOutcome =
    pickedNames.length > 1
      ? `${pickedNames[0]} + ${pickedNames.length - 1}`
      : pickedNames.length === 1
        ? pickedNames[0]
        : 'no one assigned';
  const corpName = data.corporations.find((c) => c.id === values.corporationId)?.name;
  const billingOutcome = values.accountType === 'CORPORATE' ? (corpName ?? 'Corporate') : 'Online';

  const typedReading = Number(values.odometerReading || 0);
  const lastReading = data.selectedSummary?.vmmsOdometer ?? selectedTruck?.lastOdometer ?? 0;

  const draftSummary = useMemo(() => {
    if (!pendingDraft) return null;
    const dTruck = data.trucks.find((t) => t.id === pendingDraft.values.vehicleId);
    const issueCount = pendingDraft.values.issues?.length ?? 0;
    const mechCount = pendingDraft.values.mechanicIds?.length ?? 0;
    const parts: string[] = [];
    if (dTruck) parts.push(dTruck.plateNumber);
    if (issueCount > 0) parts.push(`${issueCount} issue${issueCount === 1 ? '' : 's'}`);
    parts.push(mechCount > 0 ? `${mechCount} mechanic${mechCount === 1 ? '' : 's'}` : 'no mechanic yet');
    return {
      savedTime: formatNearDateTime(new Date(pendingDraft.savedAt), now),
      detail: parts.join(', '),
    };
  }, [data.trucks, now, pendingDraft]);

  if (receipt) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4 py-4">
        <div className="flex flex-col gap-4 rounded-xl border border-transparent bg-card p-6 shadow-card">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-success-bg text-success">
              <Check aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-title text-foreground">Ticket ready to save</h1>
              <p className="mt-1 text-small text-muted-foreground">
                Fixture mode built the request body and logged it to the browser console without calling the server.
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-y border-divider py-4 text-small sm:grid-cols-2">
            <div>
              <dt className="text-label">Ticket</dt>
              <dd className="font-mono font-medium text-foreground">{receipt.repairNumber}</dd>
            </div>
            <div>
              <dt className="text-label">Truck</dt>
              <dd className="flex items-baseline gap-2">
                <PlateText plate={receipt.plate} />
                <span className="text-muted-foreground">{receipt.model}</span>
              </dd>
            </div>
            <div>
              <dt className="text-label">Garage</dt>
              <dd className="text-foreground">{receipt.garageName}</dd>
            </div>
            <div>
              <dt className="text-label">Due</dt>
              <dd className="text-foreground tabular-nums">{receipt.dueLabel}</dd>
            </div>
            <div>
              <dt className="text-label">Assigned</dt>
              <dd className="text-foreground">
                {receipt.mechanicNames.length > 0 ? receipt.mechanicNames.join(', ') : 'Open (unassigned)'}
              </dd>
            </div>
            <div>
              <dt className="text-label">Billing</dt>
              <dd className="text-foreground">{receipt.billingLabel}</dd>
            </div>
          </dl>

          <details className="rounded-lg bg-muted p-3 text-caption">
            <summary className="cursor-pointer font-medium text-foreground">
              Request body (POST /vrms/repairs)
            </summary>
            <pre className="mt-2 overflow-x-auto font-mono text-caption text-muted-strong">
              {JSON.stringify(receipt.payload, null, 2)}
            </pre>
          </details>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" asChild>
              <Link to="/repairs">Back to Repair tickets</Link>
            </Button>
            <Button type="button" onClick={handleStartAnother}>
              Create another ticket
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col new-ticket-shell">
      <div className="mb-3 flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-title text-foreground">New ticket</h1>
        <span className="text-small text-muted-foreground tabular-nums">
          Reported by {reporter} today, {formatClockTime(openedAt)}
        </span>
        {initial.openedFromTruckPlate && (
          <span className="text-small text-muted-foreground md:ml-auto">
            Opened from {initial.openedFromTruckPlate}’s page
          </span>
        )}
        {initial.referralWorkOrder && (
          <span className="text-small text-muted-foreground md:ml-auto">
            From VMMS referral {initial.referralWorkOrder}
          </span>
        )}
      </div>

      {pendingDraft && draftSummary && (
        <div
          role="status"
          className="mb-3 flex shrink-0 flex-wrap items-center gap-3 rounded-xl bg-info-bg px-4 py-2.5 text-small text-foreground"
        >
          <History aria-hidden="true" className="size-4.5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <strong className="font-semibold">You left a ticket half done</strong> ({draftSummary.savedTime}):{' '}
            {draftSummary.detail}.
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={handleRestoreDraft}>
              Restore your draft
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={handleDiscardDraft}>
              Discard
            </Button>
          </div>
        </div>
      )}

      {(restoreNote || initial.referralBlockerNote) && (
        <div
          role="status"
          className="mb-3 flex shrink-0 items-center gap-2 rounded-xl bg-warning-bg px-4 py-2 text-small text-warning"
        >
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          <span>{restoreNote ?? initial.referralBlockerNote}</span>
        </div>
      )}

      <section
        aria-label="New ticket"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-transparent bg-card shadow-card"
      >
        <nav
          aria-label="Steps"
          className="grid shrink-0 grid-cols-1 border-b border-divider sm:grid-cols-3"
        >
          {stepMeta.map(({ n, label, summary, warn }) => {
            const isCurrent = step === n;
            const isDone = !isCurrent && seen[n] && !warn;
            const hasWarn = Boolean(warn);

            return (
              <button
                key={n}
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => goToStep(n)}
                className={cn(
                  'relative flex items-center gap-3 border-b-2 px-4 py-3 text-left transition-colors outline-none',
                  'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  isCurrent ? 'border-b-primary bg-card' : 'border-b-transparent hover:bg-background',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'inline-flex size-6.5 shrink-0 items-center justify-center rounded-full text-caption font-semibold tabular-nums',
                    isCurrent
                      ? 'bg-primary text-primary-foreground'
                      : hasWarn
                        ? 'bg-warning-bg text-warning'
                        : isDone
                          ? 'bg-success-bg text-success'
                          : 'bg-muted text-muted-foreground',
                  )}
                >
                  {isDone ? <Check className="size-3.5" strokeWidth={2.5} /> : hasWarn && !isCurrent ? '!' : n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-small font-semibold text-foreground">{label}</span>
                  <span
                    className={cn(
                      'block truncate text-caption tabular-nums',
                      hasWarn ? 'font-medium text-warning' : 'text-muted-foreground',
                    )}
                  >
                    {warn ?? summary}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>

        {needBanner && (
          <div
            role="alert"
            className="flex shrink-0 items-center gap-2 border-b border-divider bg-error-bg px-5 py-2 text-small font-medium text-error"
          >
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
            <span>To create the ticket: {needBanner}.</span>
          </div>
        )}

        {step === 1 && (
          <Step1Truck
            now={now}
            values={effectiveValues}
            garages={data.garages}
            trucks={data.trucks}
            tripsByVehicleId={data.tripsByVehicleId}
            tripsLoading={data.tripsLoading}
            highlightedId={shownTruckId}
            search={truckSearch}
            onSearchChange={handleSearchChange}
            previewSummary={effectivePreviewSummary}
            selectedSchedule={data.selectedSchedule}
            drivers={data.drivers}
            driverOptional={driverOptional}
            validation={validation}
            showValidationErrors={Boolean(needBanner)}
            onHighlightChange={setHighlightedVehicleId}
            onGarageChange={handleGarageChange}
            onPickTruck={handlePickTruck}
            onOdometerChange={(v) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, odometerReading: v }));
            }}
            onSelectDriver={(driverId, driverLabel) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, driverId, driverLabel }));
            }}
            onDriverSearchChange={setDriverQuery}
            onToggleAddingDriver={(adding) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, addingDriver: adding }));
            }}
            onNewDriverNameChange={(v) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, newDriverName: v }));
            }}
            onNewDriverLicenseChange={(v) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, newDriverLicense: v }));
            }}
          />
        )}

        {step === 2 && (
          <Step2Issues
            now={now}
            knowledgeEnabled={knowledgeOn}
            showValidationErrors={Boolean(needBanner)}
            truck={selectedTruck}
            summary={data.selectedSummary}
            issues={values.issues}
            openIssueIndex={safeIssueIndex}
            categories={data.categories}
            entries={data.entries}
            guideMatches={data.guideMatches}
            onOpenIssueChange={setOpenIssueIndex}
            onAddIssue={handleAddIssue}
            onRemoveIssue={handleRemoveIssue}
            onUpdateIssue={handleUpdateIssue}
            onApplyGuide={handleApplyGuide}
            onUnlinkGuide={handleUnlinkGuide}
            onPickCommonChip={handlePickCommonChip}
          />
        )}

        {step === 3 && (
          <Step3BillingWhenWho
            now={now}
            values={effectiveValues}
            options={data.options}
            truck={selectedTruck}
            garageName={selectedGarage?.name ?? ''}
            selectedSchedule={data.selectedSchedule}
            priorityDues={priorityDues}
            activeDueAt={activeDueAt}
            workHours={workHours}
            categories={data.categories}
            corporations={data.corporations}
            rankedAssignees={rankedAssignees}
            comebackIds={comebackIds}
            droppedMechanicNote={droppedMechanicNote}
            validation={validation}
            showValidationErrors={Boolean(needBanner)}
            onSelectPriority={(priority: PriorityLevel) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, priority }));
            }}
            onToggleCustomDue={handleToggleCustomDue}
            onCustomDayChange={(customDay) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, customDay }));
            }}
            onCustomTimeChange={(customTime) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, customTime }));
            }}
            onAccountTypeChange={(accountType: AccountType) => {
              setNeedBanner(null);
              editValues((prev) => ({
                ...prev,
                accountType,
                corporationId: accountType === 'ONLINE' ? '' : prev.corporationId,
              }));
            }}
            onCorporationChange={(corporationId) => {
              setNeedBanner(null);
              editValues((prev) => ({ ...prev, corporationId }));
            }}
            onToggleMechanic={handleToggleMechanic}
          />
        )}

        <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-divider bg-card px-4 py-3 md:px-5">
          {step > 1 ? (
            <Button type="button" variant="outline" onClick={() => goToStep((step - 1) as NewTicketStep)}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              Back
            </Button>
          ) : (
            <Button type="button" variant="ghost" asChild>
              <Link to={referralParam ? '/repairs?view=referrals' : '/repairs'}>Cancel</Link>
            </Button>
          )}

          <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
            {step === 3 ? (
              <span className="hidden truncate text-small text-muted-strong tabular-nums sm:inline">
                {selectedTruck ? <PlateText plate={selectedTruck.plateNumber} /> : 'No truck'}, due{' '}
                {dueText ?? 'not set'}
                {isCustomActive ? ' (custom)' : ''}, {whoOutcome}, {billingOutcome}
              </span>
            ) : (
              <span className="hidden truncate text-small text-muted-foreground sm:inline">
                {step === 1 && inRepair
                  ? 'This truck already has an open ticket'
                  : step === 1 && selectedTruck && validation.odometerError
                    ? 'Enter the odometer reading'
                    : step === 1 && selectedTruck && (validation.driverError || validation.newDriverNameError || validation.newDriverLicenseError)
                      ? 'Choose or add a driver'
                      : step === 2 && !validation.step2Ok
                        ? validation.step2Problem
                        : step === 2 && workHours > 0
                          ? `The issues need ${formatHours(workHours)}`
                          : ''}
              </span>
            )}

            {step < 3 ? (
              <Button
                type="button"
                disabled={step === 1 ? !validation.step1Ok : !validation.step2Ok}
                onClick={() => goToStep((step + 1) as NewTicketStep)}
              >
                Continue
                <ChevronRight aria-hidden="true" className="size-4" />
              </Button>
            ) : (
              <Button type="button" onClick={() => handleCreateClick(false)}>
                Create ticket
              </Button>
            )}
          </div>
        </footer>
      </section>

      <ResponsiveDialog
        open={jumpDialogOpen}
        onOpenChange={setJumpDialogOpen}
        title="Check the odometer"
        description={`${selectedTruck?.plateNumber ?? 'The truck'} read ${lastReading.toLocaleString('en-US')} km in VMMS. ${typedReading.toLocaleString('en-US')} km is ${(typedReading - lastReading).toLocaleString('en-US')} km more, a jump the server asks you to confirm.`}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setJumpDialogOpen(false)}>
              Change the reading
            </Button>
            <Button type="button" disabled={!jumpConfirmed} onClick={() => handleCreateClick(true)}>
              Create ticket
            </Button>
          </>
        }
      >
        <label className="flex min-h-11 items-center gap-2 text-body text-foreground md:min-h-0">
          <Checkbox checked={jumpConfirmed} onCheckedChange={(checked) => setJumpConfirmed(checked === true)} />
          The reading is right: {typedReading.toLocaleString('en-US')} km
        </label>
      </ResponsiveDialog>
    </div>
  );
}
