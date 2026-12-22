import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ListError } from '@/components/shared/ListError';
import { PlateText } from '@/components/shared/PlateText';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/context/toast';
import { useGaragePicker } from '@/features/garages/useGaragePicker';
import { useAuthStore } from '@/store/authStore';
import { useCan, useModuleOn, usePermissions } from '@/lib/permissions/usePermissions';
import { cn } from '@/lib/utils';
import { rootCausesFor } from '@/lib/repairOptions';
import type { AccountType, PriorityLevel } from '@/types';
import { getNewTicketOptions, getNewTicketTrucks } from '@/lib/api/newTicketApi';
import { referralLabel, type ReferralDetail } from '@/lib/api/referralsApi';
import { createRepair } from '@/lib/api/repairApi';
import { getGarages, type GarageOption } from '@/lib/api/vrmsConfigApi';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { RegisterRequests } from '../components/register/RegisterRequests';
import { allowedFormGarages } from '../lib/formGarages';
import { useReferral } from '../hooks/useReferral';
import { useIssueHints } from '../hooks/useIssueHints';
import { toCreateProblem, type CreateProblem } from './createErrors';
import { formatClockTime, formatHours, formatNearDateTime } from '@/lib/utils/format';
import { computeDueAt } from '../lib/computeDueAt';
import { findingDescription, referralBlocker, referralGarageId } from '../lib/referralPrefill';
import { MAX_ISSUES } from '../lib/repairFormSchema';
import {
  clearNewTicketDraft,
  hasDraftContent,
  isDraftForLink,
  loadNewTicketDraft,
  saveNewTicketDraft,
  type StoredNewTicketDraft,
} from './draftStore';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  buildAiHelp,
  buildCreatePayload,
  buildOffers,
  comebackMechanicIds,
  createEmptyIssue,
  applyDriverPrefill,
  createInitialFormState,
  customDueToDate,
  droppedMechanicsNote,
  issuesToDueInputs,
  rankAssignees,
  resolveHighlight,
  restoreDraft,
  shownMechanicIds,
  startingOdometer,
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
  NewTicketOptions,
  NewTicketFormState,
  NewTicketIssueDraft,
  NewTicketStep,
  NewTicketTruck,
} from './types';
import { AboutPage } from '../../help/AboutPage';

interface InitialBootstrap {
  step: NewTicketStep;
  values: NewTicketFormState;
  seen: Record<NewTicketStep, boolean>;
  openedFromTruckPlate: string | null;
  referralSourceLine: string | null;
  referralBlockerNote: string | null;
  /** The referral the ticket answers, null when the link's referral can't be used. */
  referralId: string | null;
  /** Spec 0052, AC-19: VMMS's own priority for that referral, shown and never applied. */
  vmmsPriority: 'HIGH' | 'MEDIUM' | 'LOW' | null;
}

export interface NewTicketBase {
  options: NewTicketOptions;
  trucks: NewTicketTruck[];
  /** The garages this person may open a ticket in. */
  garages: GarageOption[];
  referral: ReferralDetail | null;
}

/** The cause already picked, if the new system offers it too. */
function keptRootCause(cause: string | undefined, categoryName: string) {
  return cause && rootCausesFor(categoryName).includes(cause) ? cause : '';
}

function resolveInitialState(
  base: NewTicketBase,
  topBarGarageId: string | undefined,
  topBarGarageLabel: string,
  topBarMode: 'none' | 'single' | 'menu',
  truckParam: string | null,
): InitialBootstrap {
  const defaultGarageId = topBarGarageDefault(base.garages, {
    mode: topBarMode,
    garageId: topBarGarageId,
    label: topBarGarageLabel,
  });
  const blank = {
    step: 1 as const,
    values: createInitialFormState(defaultGarageId),
    seen: { 1: true, 2: false, 3: false },
    openedFromTruckPlate: null,
    referralSourceLine: null,
    referralBlockerNote: null,
    referralId: null,
    vmmsPriority: null,
  };

  // AC-5: ?referral=<id> prefills truck, garage, odometer and findings, starts on step 2 (driver optional).
  const ref = base.referral;
  if (ref) {
      const refTruck =
        base.trucks.find((t) => t.id === ref.vehicle.id || t.plateNumber === ref.vehicle.plateNumber) ?? null;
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
          ...createInitialFormState(referralGarageId(ref, base.garages) ?? refTruck?.homeGarage?.id ?? defaultGarageId),
          referralId: ref.id,
          vehicleId: refTruck?.id ?? '',
          odometerReading: String(ref.odometerReading),
          issues,
        },
        seen: { 1: true, 2: !inRepair, 3: false },
        openedFromTruckPlate: null,
        referralSourceLine: ref.workOrderNumber ? `VMMMS referral ${ref.workOrderNumber}` : referralLabel(ref),
        referralBlockerNote: inRepair
          ? (blocker ?? 'This truck already has an open ticket. Add the findings there instead.')
          : null,
        referralId: ref.id,
        vmmsPriority: ref.details?.priority ?? null,
      };
  }

  // AC-5: ?truck=<vehicleId> prefills the truck, its home garage and last driver, starts on step 2.
  if (truckParam) {
    const matched = base.trucks.find(
      (t) => t.id === truckParam || t.plateNumber.toLowerCase() === truckParam.toLowerCase(),
    );
    if (matched) {
      const inRepair = Boolean(matched.openTicket);
      return {
        step: inRepair ? 1 : 2,
        values: {
          ...createInitialFormState(matched.homeGarage?.id ?? defaultGarageId),
          vehicleId: matched.id,
        },
        seen: { 1: true, 2: !inRepair, 3: false },
        openedFromTruckPlate: matched.plateNumber,
        referralSourceLine: null,
        referralBlockerNote: null,
        referralId: null,
        vmmsPriority: null,
      };
    }
  }

  return blank;
}

const seenUpTo = (step: NewTicketStep): Record<NewTicketStep, boolean> => ({ 1: true, 2: step >= 2, 3: step === 3 });

function PageSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <h1 className="text-title text-foreground">New ticket</h1>
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-96 w-full" />
      <span className="sr-only">Loading the form</span>
    </div>
  );
}

const fetchOptions = () => getNewTicketOptions();
const fetchTrucks = () => getNewTicketTrucks();
const fetchGarages = () => getGarages();

/** Spec 0048: the form opens once its options, trucks and garages (and any referral) are in. */
export function NewTicketPage() {
  const [searchParams] = useSearchParams();
  const referralId = searchParams.get('referral');
  const options = useLoad('options', fetchOptions, 'The form didn’t load.');
  const trucks = useLoad('trucks', fetchTrucks, 'The trucks didn’t load.');
  const garages = useLoad('garages', fetchGarages, 'The garages didn’t load.');
  const referral = useReferral(referralId);
  const { garages: myGarages } = usePermissions();
  const seesAll = useCan('ticket.view_all');
  const allowed = useMemo(() => allowedFormGarages(garages.data, myGarages, seesAll), [garages.data, myGarages, seesAll]);

  const failed = [options, trucks, garages].find((read) => read.state === 'error' && !read.data);
  if (failed || referral.state === 'error') {
    return (
      <div className="flex flex-col gap-3">
        <h1 className="text-title text-foreground">New ticket</h1>
        <ListError
          message={failed?.errorMessage ?? (referral.state === 'error' ? referral.message : 'The form didn’t load.')}
          onRetry={() => {
            if (failed) failed.retry();
            if (referral.state === 'error') referral.retry();
          }}
        />
        <Link to="/repairs" className="text-small text-primary hover:underline">
          Back to Repair tickets
        </Link>
      </div>
    );
  }
  if (!options.data || !trucks.data || !allowed || referral.state === 'loading') return <PageSkeleton />;

  return (
    <NewTicketForm
      base={{
        options: options.data,
        trucks: trucks.data,
        garages: allowed,
        referral: referral.state === 'ready' ? referral.referral : null,
      }}
      onReloadOptions={options.refresh}
      onReloadTrucks={trucks.refresh}
    />
  );
}

interface NewTicketFormProps {
  base: NewTicketBase;
  onReloadOptions: () => Promise<unknown>;
  onReloadTrucks: () => Promise<unknown>;
}

export function NewTicketForm({ base, onReloadOptions, onReloadTrucks }: NewTicketFormProps) {
  const [searchParams] = useSearchParams();
  const truckParam = searchParams.get('truck');
  const referralParam = searchParams.get('referral');
  const navigate = useNavigate();

  const { showToast } = useToast();
  const user = useAuthStore((s) => s.user);
  const garagePicker = useGaragePicker();
  const userId = user?.id ?? 'local-user';
  const reporter = user?.name?.trim() || user?.email || 'Garage Admin';

  const knowledgeOn = useModuleOn('knowledge');
  // The "reported at" line stays at the opening time; due dates follow the clock
  const [openedAt] = useState(() => new Date());
  const [now, setNow] = useState(openedAt);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const initial = useMemo(
    () =>
      resolveInitialState(base, garagePicker.garageId, garagePicker.label, garagePicker.mode, truckParam),
    // Initialized once on mount for the opened route params
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Restore pressed on the plain page for a referral's draft: it lands here, on the referral's link
  const location = useLocation();
  const [restored] = useState(() => {
    if (!referralParam || !(location.state as { restoreDraft?: boolean } | null)?.restoreDraft) return null;
    const draft = loadNewTicketDraft(userId, openedAt.getTime());
    if (!draft) return null;
    const next = restoreDraft(draft, base.trucks, openedAt.getTime());
    // A referral answered meanwhile is not answered again
    return { ...next, values: { ...next.values, referralId: initial.referralId ?? undefined } };
  });

  const [step, setStep] = useState<NewTicketStep>(restored?.step ?? initial.step);
  const [values, setValues] = useState<NewTicketFormState>(restored?.values ?? initial.values);
  const [seen, setSeen] = useState<Record<NewTicketStep, boolean>>(restored ? seenUpTo(restored.step) : initial.seen);
  const [openIssueIndex, setOpenIssueIndex] = useState(0);
  const [highlightedVehicleId, setHighlightedVehicleId] = useState<string | null>(null);
  const [driverQuery, setDriverQuery] = useState('');
  const [truckSearch, setTruckSearch] = useState('');
  const [jumpConfirmed, setJumpConfirmed] = useState(false);
  const [serverProblem, setServerProblem] = useState<CreateProblem | null>(null);
  /** True once the user changes something; only then is the draft written. */
  const [isDirty, setIsDirty] = useState(Boolean(restored));
  const editValues = useCallback((update: (prev: NewTicketFormState) => NewTicketFormState) => {
    setIsDirty(true);
    setServerProblem(null);
    setValues(update);
  }, []);
  const [needBanner, setNeedBanner] = useState<string | null>(null);
  const [restoreNote, setRestoreNote] = useState<string | null>(restored?.note ?? null);
  const [droppedMechanicNote, setDroppedMechanicNote] = useState<string | null>(null);
  // Text in the mechanic search: with it, mechanics from other garages can be found
  const [mechanicSearch, setMechanicSearch] = useState('');
  const [jumpDialogOpen, setJumpDialogOpen] = useState(false);
  /** The server's words when it asked for the confirmation, else null. */
  const [jumpMessage, setJumpMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Set once the ticket exists, so no draft is written on the way out. */
  const [created, setCreated] = useState(false);
  const savingRef = useRef(false);

  // AC-18: check for an existing browser draft for this user (<= 7 days old).
  const [pendingDraft, setPendingDraft] = useState<StoredNewTicketDraft | null>(() => {
    if (truckParam || referralParam) return null;
    return loadNewTicketDraft(userId, openedAt.getTime());
  });
  // A link for something else never writes over or clears the draft already saved
  const [keepsOtherDraft] = useState(() => {
    if (!truckParam && !referralParam) return false;
    const draft = loadNewTicketDraft(userId, openedAt.getTime());
    return Boolean(draft) && !isDraftForLink(draft!.values, referralParam, initial.values.vehicleId);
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

  const truckGarages = useMemo(
    () => new Map(base.trucks.flatMap((t) => (t.homeGarage ? [[t.id, t.homeGarage.id] as const] : []))),
    [base.trucks],
  );
  // Trips only for the garages of the rows on screen, and only those this person may read
  const tripGarageIds = useMemo(() => {
    const readable = new Set(base.garages.map((g) => g.id));
    const shown = visibleTrucks(base.trucks, truckSearch, values.garageId).ordered;
    return [...new Set(shown.map((t) => t.homeGarage?.id ?? ''))].filter((id) => readable.has(id)).sort();
  }, [base.garages, base.trucks, truckSearch, values.garageId]);

  const highlightedOrPicked = useMemo(
    () =>
      resolveHighlight(
        visibleTrucks(base.trucks, truckSearch, values.garageId).ordered,
        highlightedVehicleId,
        values.vehicleId,
        truckSearch,
      ),
    [base.trucks, highlightedVehicleId, truckSearch, values.garageId, values.vehicleId],
  );
  const shownTruckId = highlightedOrPicked;

  const data = useNewTicketData({
    garageId: values.garageId,
    previewVehicleId: shownTruckId,
    selectedVehicleId: values.vehicleId || null,
    referralId: initial.referralId ?? undefined,
    categoryIds: activeCategoryIds,
    openIssueId: currentOpenIssue?.id ?? '',
    openIssueQuery: currentOpenIssue?.description ?? '',
    openIssueCategoryId: currentOpenIssue?.categoryId ?? '',
    driverQuery,
    canAssign: base.options.canAssign,
    mechanicSearch,
    tripGarageIds,
    truckGarages,
  });

  if (seenTopBarKey !== topBarKey) {
    setSeenTopBarKey(topBarKey);
    if (!garageTouched && !values.vehicleId) {
      const garageId = topBarGarageDefault(base.garages, garagePicker);
      setValues((prev) => ({ ...prev, garageId }));
      setHighlightedVehicleId(null);
    }
  }

  const selectedTruck = useMemo(
    () => base.trucks.find((t) => t.id === values.vehicleId) ?? null,
    [base.trucks, values.vehicleId],
  );
  const selectedGarage = useMemo(
    () => base.garages.find((g) => g.id === values.garageId) ?? null,
    [base.garages, values.garageId],
  );

  const categoriesById = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );
  const entriesById = useMemo(() => new Map(data.entries.map((e) => [e.id, e])), [data.entries]);

  // Spec 0042, AC-15 and AC-16: the AI's hints for the open issue. A blank issue above goes by its guide's name.
  const hints = useIssueHints(
    {
      text: currentOpenIssue?.description ?? '',
      vehicleId: values.vehicleId || undefined,
      draftIssues: values.issues
        .slice(0, safeIssueIndex)
        .map((issue) => issue.description.trim() || entriesById.get(issue.knowledgeEntryId)?.name || 'Issue'),
    },
    `${currentOpenIssue?.id}|${values.vehicleId}`,
  );
  const aiHelp = useMemo(() => buildAiHelp(hints, entriesById, categoriesById), [categoriesById, entriesById, hints]);

  // Live spec 0030 due date calculations for all four priorities
  const dueInputs = useMemo(
    () => issuesToDueInputs(values.issues, entriesById, categoriesById),
    [categoriesById, entriesById, values.issues],
  );
  const workHours = useMemo(
    () => totalWorkHours(values.issues, entriesById, categoriesById, base.options.maxIssueHours, knowledgeOn),
    [categoriesById, base.options.maxIssueHours, entriesById, knowledgeOn, values.issues],
  );

  const priorityDues = useMemo<Record<PriorityLevel, Date>>(() => {
    const map = {} as Record<PriorityLevel, Date>;
    for (const level of PRIORITY_ORDER) {
      const res = computeDueAt({
        priority: level,
        issues: dueInputs,
        settings: {
          priorityHours: base.options.priorityHours,
          maxIssueHours: base.options.maxIssueHours,
          knowledgeEnabled: knowledgeOn,
        },
        now,
      });
      map[level] = new Date(res.dueAt);
    }
    return map;
  }, [base.options.maxIssueHours, base.options.priorityHours, dueInputs, knowledgeOn, now]);

  // Null while a custom date is half typed: the priority's date must not pose as it
  const isCustomActive = values.dueMode === 'custom' && base.options.canSetDueDate;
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
        base.options.canAssign,
      ),
    [comebackIds, base.options.canAssign, rankedAssignees, values.mechanicIds, values.mechanicsTouched],
  );

  const effectiveValues = useMemo<NewTicketFormState>(
    () => ({ ...values, mechanicIds: effectiveMechanicIds }),
    [effectiveMechanicIds, values],
  );

  const driverOptional = Boolean(initial.referralId);

  // Spec 0016, AC-12 and spec 0029, AC-31: once per picked truck, an empty reading (or a referral's
  // older one) starts at VMMS's
  const [filledFor, setFilledFor] = useState<string | null>(null);
  const summary = data.selectedSummary;
  if (summary && summary.id === values.vehicleId && filledFor !== summary.id) {
    setFilledFor(summary.id);
    setValues((prev) => ({
      ...prev,
      odometerReading: startingOdometer(
        prev.odometerReading,
        summary.vmmsOdometer,
        initial.referralId ? base.referral?.odometerReading : undefined,
      ),
    }));
  }

  // Spec 0052, AC-42: once per picked truck (referral included), an empty, untouched driver starts
  // at the newest known driver. Should the read itself fail, the summary's last driver stands in.
  const [driverFilledFor, setDriverFilledFor] = useState<string | null>(null);
  const lastDriver = data.lastDriver;
  if (lastDriver && lastDriver.vehicleId === values.vehicleId && driverFilledFor !== lastDriver.vehicleId) {
    const fallback = lastDriver.state === 'error' && summary?.id === values.vehicleId ? summary.lastDriver : null;
    if (lastDriver.answer || fallback) {
      setDriverFilledFor(lastDriver.vehicleId);
      setValues((prev) =>
        lastDriver.answer
          ? applyDriverPrefill(prev, lastDriver.answer)
          : fallback && !prev.driverTouched && !prev.driverId && !prev.addingDriver
            ? { ...prev, driverId: fallback.id, driverLabel: fallback.name }
            : prev,
      );
    }
  }

  const validateAt = useCallback(
    (at: Date) =>
      validateNewTicket(effectiveValues, {
        truck: selectedTruck,
        summary: data.selectedSummary,
        options: base.options,
        now: at,
        driverOptional,
      }),
    [base.options, data.selectedSummary, driverOptional, effectiveValues, selectedTruck],
  );
  const validation = useMemo(() => validateAt(now), [now, validateAt]);

  // AC-15: a tick on someone no longer listed (garage changed, draft restored) goes, with a note
  if (data.assigneesReady && values.mechanicsTouched && !created) {
    const listed = new Set([...data.assignees, ...data.extraAssignees].map((m) => m.id));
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

  // AC-18: the draft is written only after the user changes something, and never over the draft a
  // truck's or a referral's link found for something else.
  useEffect(() => {
    if (!user?.id || created || pendingDraft || keepsOtherDraft || !isDirty) return;
    if (hasDraftContent(effectiveValues)) saveNewTicketDraft(userId, step, effectiveValues, Date.now());
    else clearNewTicketDraft(userId);
  }, [created, effectiveValues, isDirty, keepsOtherDraft, pendingDraft, step, user?.id, userId]);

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
      editValues((prev) => {
        const isSameTruck = prev.vehicleId === truck.id;
        return {
          ...prev,
          garageId: prev.garageId || truck.homeGarage?.id || '',
          vehicleId: truck.id,
          odometerReading: isSameTruck ? prev.odometerReading : '',
          addingDriver: isSameTruck ? prev.addingDriver : false,
          driverId: isSameTruck ? prev.driverId : '',
          driverLabel: isSameTruck ? prev.driverLabel : '',
          driverTouched: isSameTruck ? prev.driverTouched : false,
          fromBmsTrip: isSameTruck ? prev.fromBmsTrip : '',
          newDriverName: isSameTruck ? prev.newDriverName : '',
          newDriverLicense: isSameTruck ? prev.newDriverLicense : '',
        };
      });
    },
    [editValues],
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
        // A guide carries no cause: the picked one stays only if the guide's system has it
        rootCause: keptRootCause(values.issues[index]?.rootCause, guide.categoryName),
      });
    },
    [handleUpdateIssue, values.issues],
  );

  const handleUnlinkGuide = useCallback(
    (index: number) => handleUpdateIssue(index, { knowledgeEntryId: '' }),
    [handleUpdateIssue],
  );

  const handlePickCommonChip = useCallback(
    (chip: CommonIssueItem) => {
      const entry = entriesById.get(chip.knowledgeEntryId);
      const patch = {
        description: entry?.descriptionTemplate || chip.name,
        knowledgeEntryId: chip.knowledgeEntryId,
        categoryId: chip.categoryId,
        rootCause: '',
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
    [editValues, entriesById, handleUpdateIssue, values.issues],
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
    // A draft from a referral opens on that referral's link, which brings the referral back with it
    const from = pendingDraft.values.referralId;
    if (from) {
      navigate(`/repairs/new?referral=${encodeURIComponent(from)}`, { replace: true, state: { restoreDraft: true } });
      return;
    }
    const next = restoreDraft(pendingDraft, base.trucks, Date.now());
    // Ticks no longer listed are dropped by the check above, with its note
    setDroppedMechanicNote(null);
    setGarageTouched(true);
    setIsDirty(true);
    setValues(next.values);
    setStep(next.step);
    setSeen(seenUpTo(next.step));
    setPendingDraft(null);
    setRestoreNote(next.note);
  }, [base.trucks, navigate, pendingDraft]);

  const handleDiscardDraft = useCallback(() => {
    clearNewTicketDraft(userId);
    setPendingDraft(null);
  }, [userId]);

  // What step 2's panel showed for each issue, recorded as offers on save (spec 0044, AC-38)
  const [offeredByIssue, setOfferedByIssue] = useState<ReadonlyMap<string, string[]>>(new Map());
  const [aiOfferedByIssue, setAiOfferedByIssue] = useState<ReadonlyMap<string, string[]>>(new Map());
  const openIssueId = currentOpenIssue?.id;
  const shownAiKey = aiHelp?.guides.map((g) => g.id).join(',') ?? '';
  if (openIssueId && shownAiKey && (aiOfferedByIssue.get(openIssueId) ?? []).join(',') !== shownAiKey) {
    setAiOfferedByIssue(new Map(aiOfferedByIssue).set(openIssueId, shownAiKey.split(',')));
  }
  const shownGuideKey = data.guideMatches.map((g) => g.id).join(',');
  if (openIssueId && shownGuideKey && (offeredByIssue.get(openIssueId) ?? []).join(',') !== shownGuideKey) {
    setOfferedByIssue(new Map(offeredByIssue).set(openIssueId, shownGuideKey.split(',')));
  }

  const submit = useCallback(
    async (confirmJump: boolean) => {
      if (!selectedTruck || !selectedGarage || savingRef.current) return;
      const payload = buildCreatePayload(effectiveValues, {
        truck: selectedTruck,
        garageName: selectedGarage.name,
        options: base.options,
        confirmOdometerJump: confirmJump,
        referralId: initial.referralId ?? undefined,
        offers: new Map(
          effectiveValues.issues.map((issue) => [
            issue.id,
            buildOffers(aiOfferedByIssue.get(issue.id) ?? [], offeredByIssue.get(issue.id) ?? []),
          ]),
        ),
      });
      savingRef.current = true;
      setSaving(true);
      setServerProblem(null);
      setNeedBanner(null);
      try {
        const ticket = await createRepair(payload);
        setCreated(true);
        if (!keepsOtherDraft) clearNewTicketDraft(userId);
        showToast(`${ticket.repairNumber} created.`, 'success');
        // Spec 0029, AC-5: saved on the last copy of the truck; the sync catches up later
        if (ticket.fleetStale) {
          showToast('VMMMS can’t be reached, using the last copy', 'warning', {
            body: 'The truck’s details on this ticket come from VRMS’s last copy and update once VMMMS is back.',
          });
        }
        navigate(`/repairs/${ticket.id}`, { replace: true });
      } catch (err) {
        savingRef.current = false;
        setSaving(false);
        let problem = toCreateProblem(err);
        if (problem.jump) {
          setJumpConfirmed(false);
          setJumpMessage(problem.message);
          setJumpDialogOpen(true);
          return;
        }
        setJumpDialogOpen(false);
        // A 403 names no right: re-read them and say which one went
        if (problem.denied) {
          const fresh = await getNewTicketOptions().catch(() => null);
          if (fresh && base.options.canSetDueDate && !fresh.canSetDueDate) {
            problem = { ...problem, message: 'You can no longer set a custom due date.' };
          } else if (fresh && base.options.canAssign && !fresh.canAssign) {
            problem = { ...problem, message: 'You can no longer assign mechanics.' };
          }
          void onReloadOptions();
        }
        setServerProblem(problem);
        goToStep(problem.step);
        showToast(problem.message, 'error');
        // What the form listed may be out of date now
        void onReloadTrucks();
        data.assigneesRead.retry();
      }
    },
    [
      base.options,
      data.assigneesRead,
      effectiveValues,
      goToStep,
      initial.referralId,
      keepsOtherDraft,
      navigate,
      offeredByIssue,
      aiOfferedByIssue,
      onReloadOptions,
      onReloadTrucks,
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
    setServerProblem(null);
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
        setJumpMessage(null);
        setJumpDialogOpen(true);
        return;
      }
      void submit(confirmedJump);
    },
    [refuseCreate, setNow, submit, validateAt],
  );

  // "Use <name>" after DRIVER_EXISTS: switch from the new driver fields to that driver
  const switchToExistingDriver = (driver: { id: string; name: string }) => {
    editValues((prev) => ({
      ...prev,
      addingDriver: false,
      driverId: driver.id,
      driverLabel: driver.name,
      driverTouched: true,
      fromBmsTrip: '',
      newDriverName: '',
      newDriverLicense: '',
    }));
  };

  // A truck VMMS added after being asked: pick it like a row
  const pickAddedTruck = (plate: string) => {
    const truck = base.trucks.find((t) => t.plateNumber === plate);
    if (truck) handlePickTruck(truck);
  };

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
    .map((id) => (rankedAssignees.find((m) => m.id === id) ?? data.extraAssignees.find((m) => m.id === id))?.name)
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
    const dTruck = base.trucks.find((t) => t.id === pendingDraft.values.vehicleId);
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
  }, [base.trucks, now, pendingDraft]);

  return (
    <div className="flex flex-col new-ticket-shell">
      <div className="mb-3 flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        {/* Spec 0054, AC-8 */}
        <div className="flex items-center gap-1 self-center">
          <h1 className="text-title text-foreground">New ticket</h1>
          <AboutPage id="new-repair" />
        </div>
        <span className="text-small text-muted-foreground tabular-nums">
          Reported by {reporter} today, {formatClockTime(openedAt)}
        </span>
        {initial.openedFromTruckPlate && (
          <span className="text-small text-muted-foreground md:ml-auto">
            Opened from {initial.openedFromTruckPlate}’s page
          </span>
        )}
        {initial.referralSourceLine && (
          <span className="text-small text-muted-foreground md:ml-auto">
            From {initial.referralSourceLine}
          </span>
        )}
      </div>

      {keepsOtherDraft && (
        <div role="status" className="mb-3 flex shrink-0 items-center gap-2 rounded-xl bg-info-bg px-4 py-2 text-small text-foreground">
          <History aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span>Your half done ticket is still saved, so this one isn’t saved as a draft.</span>
        </div>
      )}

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

        {serverProblem && (
          <div
            role="alert"
            className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-divider bg-error-bg px-5 py-2 text-small font-medium text-error"
          >
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
            <span>{serverProblem.message}</span>
            {serverProblem.ticket && (
              <Link to={`/repairs/${serverProblem.ticket.id}`} className="underline underline-offset-2">
                Open {serverProblem.ticket.repairNumber}
              </Link>
            )}
            {serverProblem.driver && (
              <Button type="button" size="sm" variant="outline" onClick={() => switchToExistingDriver(serverProblem.driver!)}>
                Use {serverProblem.driver.name}
              </Button>
            )}
          </div>
        )}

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
            garages={base.garages}
            trucks={base.trucks}
            tripsByVehicleId={data.tripsByVehicleId}
            tripsLoading={data.tripsLoading}
            highlightedId={shownTruckId}
            search={truckSearch}
            onSearchChange={handleSearchChange}
            previewSummary={data.previewSummary}
            summaryRead={data.summaryRead}
            lastDriver={
              data.lastDriver?.vehicleId === values.vehicleId
                ? data.lastDriver.answer
                : null
            }
            lastDriverLoading={data.lastDriver?.state === "loading"}
            driversRead={data.driversRead}
            registerSlot={
              <RegisterRequests garages={base.garages} plates={base.trucks.map((t) => t.plateNumber)} onUse={pickAddedTruck} />
            }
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
              editValues((prev) => ({
                ...prev,
                driverId,
                driverLabel,
                driverTouched: true,
              }));
            }}
            onDriverSearchChange={setDriverQuery}
            onToggleAddingDriver={(adding) => {
              setNeedBanner(null);
              editValues((prev) => ({
                ...prev,
                addingDriver: adding,
                driverTouched: true,
              }));
            }}
            onNewDriverNameChange={(v) => {
              setNeedBanner(null);
              editValues((prev) => ({
                ...prev,
                newDriverName: v,
                driverTouched: true,
              }));
            }}
            onNewDriverLicenseChange={(v) => {
              setNeedBanner(null);
              editValues((prev) => ({
                ...prev,
                newDriverLicense: v,
                driverTouched: true,
              }));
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
            aiHelp={aiHelp}
            categoriesRead={data.categoriesRead}
            entriesRead={data.entriesRead}
            guideRead={data.guideRead}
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
            options={base.options}
            truck={selectedTruck}
            garageName={selectedGarage?.name ?? ''}
            selectedSchedule={data.selectedSchedule}
            priorityDues={priorityDues}
            vmmsPriority={initial.vmmsPriority}
            activeDueAt={activeDueAt}
            workHours={workHours}
            categories={data.categories}
            corporations={data.corporations}
            corporationsRead={data.corporationsRead}
            assigneesRead={data.assigneesRead}
            rankedAssignees={rankedAssignees}
            extraAssignees={data.extraAssignees}
            searchHitIds={data.searchHitIds}
            mechanicSearch={mechanicSearch}
            onMechanicSearch={setMechanicSearch}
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
              <Link to={referralParam ? '/repairs/referrals' : '/repairs'}>Cancel</Link>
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
                    ? validation.odometerError.replace(/\.$/, '')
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
              <Button type="button" loading={saving} onClick={() => handleCreateClick(false)}>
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
        description={jumpMessage ?? `${selectedTruck?.plateNumber ?? 'The truck'} read ${lastReading.toLocaleString('en-US')} km in VMMMS. ${typedReading.toLocaleString('en-US')} km is ${(typedReading - lastReading).toLocaleString('en-US')} km more, a jump the server asks you to confirm.`}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setJumpDialogOpen(false)}>
              Change the reading
            </Button>
            <Button type="button" loading={saving} disabled={!jumpConfirmed} onClick={() => handleCreateClick(true)}>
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
