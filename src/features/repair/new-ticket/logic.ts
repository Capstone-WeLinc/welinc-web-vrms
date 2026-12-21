import type { FixOffer, IssueHintsResult } from '../../../lib/api/aiApi';
import type { PriorityLevel } from '../../../types';
import type { UpcomingTrip } from '../../../lib/api/expediteApi';
import type { EntryOption, IssueCategory } from '../../../lib/api/knowledgeApi';
import { formatClockTime, formatHours, formatIsoDate } from '../../../lib/utils/format';
import {
  DESCRIPTION_LIMIT,
  LICENSE_FORMAT_MESSAGE,
  LICENSE_PATTERN,
  MAX_ISSUES,
  NAME_LIMIT,
} from '../lib/repairFormSchema';
import { issueFixHours, sumIssueHours, type DueIssueInput } from '../lib/computeDueAt';
import type {
  GuideMatchItem,
  NewTicketAssignee,
  NewTicketCreatePayload,
  NewTicketFormState,
  NewTicketIssueDraft,
  NewTicketOptions,
  NewTicketStep,
  NewTicketTruck,
  NewTicketVehicleSummary,
  LastDriverAnswer,
} from './types';

export const PRIORITY_ORDER: readonly PriorityLevel[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

const ODOMETER_PATTERN = /^\d{1,7}$/;
export const ODOMETER_JUMP_THRESHOLD = 50_000;
const HOUR_MS = 3_600_000;

let issueSeq = 0;
export function createEmptyIssue(): NewTicketIssueDraft {
  issueSeq += 1;
  return {
    // The time part keeps a new row's key apart from the rows of a restored draft
    id: `iss-${Date.now().toString(36)}-${issueSeq}`,
    description: '',
    knowledgeEntryId: '',
    categoryId: '',
    rootCause: '',
  };
}

export function createInitialFormState(garageId = ''): NewTicketFormState {
  return {
    garageId,
    vehicleId: '',
    odometerReading: '',
    addingDriver: false,
    driverId: '',
    driverLabel: '',
    newDriverName: '',
    newDriverLicense: '',
    issues: [createEmptyIssue()],
    priority: 'MEDIUM',
    dueMode: 'priority',
    customDay: '',
    customTime: '',
    accountType: 'ONLINE',
    corporationId: '',
    mechanicIds: [],
    mechanicsTouched: false,
  };
}

/** Parses BMS serviceDate (YYYY-MM-DD, Asia/Manila) + dispatchTime (H:MM or HH:MM, null -> 00:00). */
export function tripDateTime(trip: Pick<UpcomingTrip, 'serviceDate' | 'dispatchTime'> | null | undefined): Date | null {
  if (!trip?.serviceDate) return null;
  const day = trip.serviceDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  // BMS may send "6:30": pad the hour
  const m = trip.dispatchTime ? /^(\d{1,2}):(\d{2})/.exec(trip.dispatchTime) : null;
  const time = m ? `${m[1].padStart(2, '0')}:${m[2]}` : '00:00';
  const parsed = new Date(`${day}T${time}:00+08:00`);
  return Number.isFinite(parsed.getTime()) ? parsed : null;
}

/** Parses a custom Asia/Manila YYYY-MM-DD + 24h HH:MM pair into a Date, or null if malformed. */
export function customDueToDate(day: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [y, m, d] = day.split('-').map(Number);
  const parsed = new Date(`${day}T${time}:00+08:00`);
  if (!Number.isFinite(parsed.getTime())) return null;
  // Guard against calendar rollover such as 2026-02-31
  const check = formatIsoDate(parsed);
  const expected = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return check === expected ? parsed : null;
}

const DROPPED_TRIP_STATUSES = new Set(['CANCELLED', 'CANCELED', 'COMPLETED']);

/**
 * The bookings still ahead, soonest first, filtered as the server's summarizeTruckTrips does:
 * cancelled and completed dropped; a trip with no dispatch time counts for its whole day.
 */
export function upcomingTripTimes<T extends Pick<UpcomingTrip, 'serviceDate' | 'dispatchTime' | 'status'>>(
  items: readonly T[],
  now: Date,
): { item: T; at: Date }[] {
  const dayStartMs = new Date(`${formatIsoDate(now)}T00:00:00+08:00`).getTime();
  return items
    .filter((item) => !DROPPED_TRIP_STATUSES.has(item.status.trim().toUpperCase()))
    .map((item) => ({ item, at: tripDateTime(item) }))
    .filter((x): x is { item: T; at: Date } => x.at !== null)
    .filter(({ item, at }) => at.getTime() >= (item.dispatchTime !== null ? now.getTime() : dayStartMs))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** AC-1: the picked garage's trucks, or every garage's matches with the picked garage's first. */
export function visibleTrucks(
  trucks: readonly NewTicketTruck[],
  search: string,
  garageId: string,
): { ready: NewTicketTruck[]; busy: NewTicketTruck[]; ordered: NewTicketTruck[] } {
  const q = search.trim().toLowerCase();
  const filtered = trucks.filter((t) => {
    if (q) {
      const hay = [t.plateNumber, t.make, t.model, t.homeGarage?.name].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    }
    return !garageId || t.homeGarage?.id === garageId;
  });
  const away = (t: NewTicketTruck) => (garageId && t.homeGarage?.id !== garageId ? 1 : 0);
  const sorted = [...filtered].sort((a, b) => away(a) - away(b));
  const ready = sorted.filter((t) => !t.openTicket);
  const busy = sorted.filter((t) => Boolean(t.openTicket));
  return { ready, busy, ordered: [...ready, ...busy] };
}

/** AC-3: the highlighted row, which the side panel previews. */
export function resolveHighlight(
  ordered: readonly NewTicketTruck[],
  highlightedId: string | null,
  pickedId: string,
  search: string,
): string | null {
  const visible = (id: string) => ordered.some((t) => t.id === id);
  if (highlightedId && visible(highlightedId)) return highlightedId;
  if (pickedId && (visible(pickedId) || !search.trim())) return pickedId;
  return ordered[0]?.id ?? (pickedId || null);
}

/** The form's garage for the top bar pick: '' is All garages. */
export function topBarGarageDefault(
  garages: readonly { id: string; name: string }[],
  picker: { mode: 'none' | 'single' | 'menu'; garageId: string | undefined; label: string },
): string {
  const match =
    garages.find((g) => g.id === picker.garageId) ??
    garages.find((g) => g.name.toLowerCase() === picker.label.toLowerCase());
  if (match) return match.id;
  return picker.mode === 'menu' ? '' : (garages[0]?.id ?? '');
}

/** AC-15: the ticks on screen: Best fit until the user touches the list, then their own. */
export function shownMechanicIds(
  values: Pick<NewTicketFormState, 'mechanicIds' | 'mechanicsTouched'>,
  ranked: readonly NewTicketAssignee[],
  comebackIds: ReadonlySet<string>,
  canAssign: boolean,
): string[] {
  if (!canAssign) return [];
  if (!values.mechanicsTouched) {
    const best = pickBestFitMechanicId(ranked, comebackIds);
    return best ? [best] : [];
  }
  return values.mechanicIds.filter((id) => ranked.some((m) => m.id === id));
}

/** AC-15: the one line note for ticks dropped because the person is no longer listed. */
export function droppedMechanicsNote(
  droppedIds: readonly string[],
  names: ReadonlyMap<string, string>,
  garageName: string | undefined,
): string {
  const who = droppedIds.map((id) => names.get(id) ?? 'A mechanic').join(', ');
  const one = droppedIds.length === 1;
  const list = garageName ? `${garageName}’s list` : 'the garage list';
  return `${who} ${one ? 'is' : 'are'} not in ${list} and ${one ? 'was' : 'were'} unticked.`;
}

export function toManilaDayAndTime(date: Date): { day: string; time: string } {
  return {
    day: formatIsoDate(date),
    time: formatClockTime(date),
  };
}

/** Spec 0048 AC-10: lowest urgency priority whose due date is on or before the next BMS trip. */
export function suggestedPriority(
  priorityDues: Record<PriorityLevel, Date>,
  nextTripAt: Date | null,
): PriorityLevel | null {
  if (!nextTripAt) return null;
  const tripMs = nextTripAt.getTime();
  const lowToHigh: PriorityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
  for (const level of lowToHigh) {
    if (priorityDues[level].getTime() <= tripMs) return level;
  }
  return null;
}

/** Spec 0048 AC-13: now if Available, no due time, or overdue; else current job's due time. */
export function mechanicFreeFrom(assignee: NewTicketAssignee, now: Date): Date {
  if (assignee.rightNow.state === 'AVAILABLE') return now;
  const dueStr = assignee.rightNow.dueAt;
  if (!dueStr) return now;
  const dueMs = Date.parse(dueStr);
  if (!Number.isFinite(dueMs) || dueMs <= now.getTime()) return now;
  return new Date(dueMs);
}

/** Spec 0048 AC-13: now with no mechanic picked, else earliest Free from (never before now). */
export function teamEarliestStart(selected: readonly NewTicketAssignee[], now: Date): Date {
  if (selected.length === 0) return now;
  let earliest = Infinity;
  for (const mechanic of selected) {
    const freeMs = mechanicFreeFrom(mechanic, now).getTime();
    if (freeMs < earliest) earliest = freeMs;
  }
  return new Date(Math.max(now.getTime(), earliest));
}

export function comebackMechanicIds(
  summary: NewTicketVehicleSummary | null | undefined,
  categoryIds: readonly string[],
): Set<string> {
  const ids = new Set<string>();
  if (!summary?.recurringIssues?.length || categoryIds.length === 0) return ids;
  const active = new Set(categoryIds);
  for (const item of summary.recurringIssues) {
    if (!active.has(item.categoryId)) continue;
    for (const mechanic of item.lastMechanics) {
      ids.add(mechanic.id);
    }
  }
  return ids;
}

export function fixesSumForCategories(assignee: NewTicketAssignee, categoryIds: readonly string[]): number {
  if (categoryIds.length === 0) return 0;
  const wanted = new Set(categoryIds);
  return assignee.fixes90.reduce((sum, entry) => (wanted.has(entry.categoryId) ? sum + entry.count : sum), 0);
}

/**
 * Spec 0048 AC-15: available first, then most fixes in 90 days summed over the ticket's systems,
 * then fewest open jobs, then name.
 */
export function rankAssignees(
  assignees: readonly NewTicketAssignee[],
  categoryIds: readonly string[],
): NewTicketAssignee[] {
  return [...assignees].sort((a, b) => {
    const availDiff = (a.rightNow.state === 'AVAILABLE' ? 0 : 1) - (b.rightNow.state === 'AVAILABLE' ? 0 : 1);
    if (availDiff !== 0) return availDiff;
    const fixDiff = fixesSumForCategories(b, categoryIds) - fixesSumForCategories(a, categoryIds);
    if (fixDiff !== 0) return fixDiff;
    const jobDiff = a.openJobs.length - b.openJobs.length;
    if (jobDiff !== 0) return jobDiff;
    return a.name.localeCompare(b.name);
  });
}

/** Spec 0048 AC-15: top ranked mechanic who is not a comeback mechanic, or null. */
export function pickBestFitMechanicId(
  ranked: readonly NewTicketAssignee[],
  comebackIds: ReadonlySet<string>,
): string | null {
  const fit = ranked.find((m) => !comebackIds.has(m.id));
  return fit?.id ?? null;
}

export function formatShiftEndMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minutes)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export interface ShiftEndSummary {
  shiftEndLabel: string;
  shiftOver: boolean;
  hoursLeft: number;
  headline: string;
  detail: string;
}

/** Spec 0048 AC-16: browser-computed shift headline from garage shiftEnd (Asia/Manila minutes). */
export function computeShiftEndSummary(shiftEndMinutes: number, now: Date, workHours: number): ShiftEndSummary {
  const shiftEndLabel = formatShiftEndMinutes(shiftEndMinutes);
  const todayManila = formatIsoDate(now);
  const shiftEndAt = new Date(`${todayManila}T${shiftEndLabel}:00+08:00`);
  const hoursLeft = (shiftEndAt.getTime() - now.getTime()) / HOUR_MS;

  if (hoursLeft <= 0) {
    return {
      shiftEndLabel,
      shiftOver: true,
      hoursLeft: 0,
      headline: 'Shift over, starts tomorrow',
      detail: `Shift ended ${shiftEndLabel} today.`,
    };
  }

  const roundedLeft = Math.max(0.5, Math.floor(hoursLeft * 2) / 2);
  if (workHours > 0 && hoursLeft < workHours) {
    return {
      shiftEndLabel,
      shiftOver: false,
      hoursLeft,
      headline: 'Can start today',
      detail: `Shift ends ${shiftEndLabel} today, ${formatHours(roundedLeft)} left, the work needs ${formatHours(workHours)}.`,
    };
  }

  return {
    shiftEndLabel,
    shiftOver: false,
    hoursLeft,
    headline: 'Can start and finish today',
    detail:
      workHours > 0
        ? `Shift ends ${shiftEndLabel} today, ${formatHours(roundedLeft)} left for the ${formatHours(workHours)} of work.`
        : `Shift ends ${shiftEndLabel} today.`,
  };
}

/** Readable duration span: "under 1 h", "16 h", "1 day", "3 days". */
export function formatHorizonSpan(ms: number): string {
  const positive = Math.max(0, ms);
  const hours = positive / HOUR_MS;
  if (hours < 1) return 'under 1 h';
  if (hours < 24) return `${Math.round(hours)} h`;
  const days = Math.max(1, Math.round(hours / 24));
  return days === 1 ? '1 day' : `${days} days`;
}

export function shortSystemLabel(name: string): string {
  if (/suspension/i.test(name)) return 'Suspension';
  if (/transmission|clutch/i.test(name)) return 'Clutch';
  return name;
}

export function issuesToDueInputs(
  issues: readonly NewTicketIssueDraft[],
  entriesById: ReadonlyMap<string, EntryOption>,
  categoriesById: ReadonlyMap<string, IssueCategory>,
): DueIssueInput[] {
  return issues.map((issue) => {
    const entry = issue.knowledgeEntryId ? entriesById.get(issue.knowledgeEntryId) : undefined;
    const category = issue.categoryId ? categoriesById.get(issue.categoryId) : undefined;
    return {
      guideTypicalHours: entry?.typicalHours ?? null,
      guideEstimatedHours: entry?.estimatedHours ?? null,
      categoryFixHours: category?.fixHours ?? null,
    };
  });
}

export function singleIssueHours(
  issue: NewTicketIssueDraft,
  entriesById: ReadonlyMap<string, EntryOption>,
  categoriesById: ReadonlyMap<string, IssueCategory>,
  knowledgeEnabled: boolean,
): number {
  const entry = issue.knowledgeEntryId ? entriesById.get(issue.knowledgeEntryId) : undefined;
  const category = issue.categoryId ? categoriesById.get(issue.categoryId) : undefined;
  return issueFixHours({
    guideTypicalHours: entry?.typicalHours ?? null,
    guideEstimatedHours: entry?.estimatedHours ?? null,
    categoryFixHours: category?.fixHours ?? null,
  }, knowledgeEnabled);
}

export function totalWorkHours(
  issues: readonly NewTicketIssueDraft[],
  entriesById: ReadonlyMap<string, EntryOption>,
  categoriesById: ReadonlyMap<string, IssueCategory>,
  maxIssueHours: number,
  knowledgeEnabled: boolean,
): number {
  return sumIssueHours(issuesToDueInputs(issues, entriesById, categoriesById), maxIssueHours, knowledgeEnabled);
}

export interface ValidationContext {
  truck: NewTicketTruck | null;
  summary: NewTicketVehicleSummary | null;
  options: NewTicketOptions;
  now: Date;
  driverOptional: boolean;
}

export interface NewTicketValidation {
  step1Ok: boolean;
  step1Problem: string | null;
  odometerError: string | null;
  odometerNeedsJumpConfirm: boolean;
  driverError: string | null;
  newDriverNameError: string | null;
  newDriverLicenseError: string | null;
  step2Ok: boolean;
  step2IncompleteCount: number;
  step2Problem: string | null;
  firstInvalidIssueIndex: number;
  step3Ok: boolean;
  step3Problem: string | null;
  customDueError: string | null;
  corporationError: string | null;
  firstCreateError: { step: NewTicketStep; message: string; issueIndex?: number } | null;
}

/**
 * The reading a truck starts with: VMMS's when the field is empty, or when it still holds a referral's
 * reading that VMMS has since passed. Anything the person typed stays.
 */
export function startingOdometer(current: string, vmmsOdometer: number | null | undefined, referralReading?: number): string {
  if (!vmmsOdometer) return current;
  const staleReferral = referralReading !== undefined && current === String(referralReading) && referralReading < vmmsOdometer;
  return !current || staleReferral ? String(vmmsOdometer) : current;
}

export function validateNewTicket(values: NewTicketFormState, ctx: ValidationContext): NewTicketValidation {
  const { truck, summary, options, now, driverOptional } = ctx;
  const floor = summary?.vmmsOdometer ?? summary?.lastOdometer ?? truck?.lastOdometer ?? 0;

  let odometerError: string | null = null;
  let odometerNeedsJumpConfirm = false;
  const rawOdo = values.odometerReading.trim();
  if (!rawOdo) {
    odometerError = 'Enter the reading on the dashboard.';
  } else if (!ODOMETER_PATTERN.test(rawOdo)) {
    odometerError = 'Use a whole number of kilometers, up to 9,999,999.';
  } else {
    const parsed = Number(rawOdo);
    if (truck && parsed < floor) {
      odometerError = `Cannot be lower than the last reading (${floor.toLocaleString('en-US')} km).`;
    } else if (truck && floor > 0 && parsed - floor > ODOMETER_JUMP_THRESHOLD) {
      odometerNeedsJumpConfirm = true;
    }
  }

  let driverError: string | null = null;
  let newDriverNameError: string | null = null;
  let newDriverLicenseError: string | null = null;
  if (values.addingDriver) {
    const name = values.newDriverName.trim();
    if (!name) newDriverNameError = 'Enter the driver’s name.';
    else if (name.length > NAME_LIMIT) newDriverNameError = `Keep it to ${NAME_LIMIT} characters.`;
    const lic = values.newDriverLicense.trim().toUpperCase();
    if (!lic) newDriverLicenseError = 'Enter the license number.';
    else if (!LICENSE_PATTERN.test(lic)) newDriverLicenseError = LICENSE_FORMAT_MESSAGE;
  } else if (!values.driverId && !driverOptional) {
    driverError = 'Choose or add a driver.';
  }

  const inRepair = Boolean(truck?.openTicket || summary?.openTicket);
  const step1Problem = !truck
    ? 'Needs a truck'
    : inRepair
      ? 'In repair already'
      : summary?.retirementPending
        ? 'Retirement pending'
        : !values.garageId
        ? 'Choose a garage'
        : odometerError
          ? 'Needs the odometer'
          : driverError || newDriverNameError || newDriverLicenseError
            ? 'Needs a driver'
            : null;
  const step1Ok = step1Problem === null;

  let step2IncompleteCount = 0;
  let firstInvalidIssueIndex = -1;
  let firstIssueProblem: string | null = null;
  const lacking = new Set<string>();
  if (values.issues.length === 0 || values.issues.length > MAX_ISSUES) {
    step2IncompleteCount = 1;
    firstInvalidIssueIndex = 0;
    firstIssueProblem = 'Add at least one issue';
  } else {
    values.issues.forEach((issue, idx) => {
      const desc = issue.description.trim();
      const hasLinkedGuide = Boolean(issue.knowledgeEntryId);
      const bad =
        (!desc && !hasLinkedGuide) ||
        desc.length > DESCRIPTION_LIMIT ||
        !issue.categoryId ||
        !issue.rootCause;
      if (bad) {
        step2IncompleteCount += 1;
        if (!issue.categoryId) lacking.add('a system');
        else if (!issue.rootCause) lacking.add('a root cause');
        else if (!desc && !hasLinkedGuide) lacking.add('a description');
        else lacking.add('a shorter description');
        if (firstInvalidIssueIndex === -1) {
          firstInvalidIssueIndex = idx;
          if (!desc && !hasLinkedGuide) firstIssueProblem = 'Describe each issue or pick a guide';
          else if (desc.length > DESCRIPTION_LIMIT) firstIssueProblem = `Keep issue descriptions to ${DESCRIPTION_LIMIT} characters`;
          else firstIssueProblem = 'Give each issue a system and root cause';
        }
      }
    });
  }
  const step2Ok = step2IncompleteCount === 0;
  const step2Problem = step2Ok
    ? null
    : `${step2IncompleteCount} issue${step2IncompleteCount === 1 ? '' : 's'} need${step2IncompleteCount === 1 ? 's' : ''} ${lacking.size === 1 ? [...lacking][0] : 'details'}`;

  let customDueError: string | null = null;
  if (values.dueMode === 'custom' && options.canSetDueDate) {
    const customDate = customDueToDate(values.customDay, values.customTime);
    if (!customDate) customDueError = 'Pick a day and a time (24 hour)';
    else if (customDate.getTime() <= now.getTime()) customDueError = 'Pick a time after now';
  }

  let corporationError: string | null = null;
  if (values.accountType === 'CORPORATE' && !values.corporationId) {
    corporationError = 'Choose the corporation before creating.';
  }

  const step3Problem = customDueError
    ? 'Custom due date needs a future time'
    : corporationError
      ? 'Needs a corporation'
      : null;
  const step3Ok = step3Problem === null;

  let firstCreateError: NewTicketValidation['firstCreateError'] = null;
  if (!step1Ok) {
    const msg = !truck
      ? 'Pick a truck'
      : inRepair
        ? 'This truck is already in repair'
        : !values.garageId
          ? 'Choose a garage'
          : odometerError
            ? odometerError.replace(/\.$/, '')
            : (driverError ?? newDriverNameError ?? newDriverLicenseError ?? 'Choose or add a driver').replace(/\.$/, '');
    firstCreateError = { step: 1, message: msg };
  } else if (!step2Ok) {
    firstCreateError = {
      step: 2,
      message: firstIssueProblem ?? 'Give each issue a system and root cause',
      issueIndex: firstInvalidIssueIndex >= 0 ? firstInvalidIssueIndex : 0,
    };
  } else if (!step3Ok) {
    firstCreateError = {
      step: 3,
      message: customDueError
        ? 'Set the custom due date and time, after now'
        : 'Choose the corporation to bill',
    };
  }

  return {
    step1Ok,
    step1Problem,
    odometerError,
    odometerNeedsJumpConfirm,
    driverError,
    newDriverNameError,
    newDriverLicenseError,
    step2Ok,
    step2IncompleteCount,
    step2Problem,
    firstInvalidIssueIndex,
    step3Ok,
    step3Problem,
    customDueError,
    corporationError,
    firstCreateError,
  };
}

/** What step 2's AI card shows for the open issue (spec 0042, AC-15, AC-16). */
export interface AiHelp {
  guides: (GuideMatchItem & { match: number | null })[];
  alreadyListed: number[];
  repeat: IssueHintsResult['repeat'];
}

const AI_GUIDES_SHOWN = 3;
/** The create route takes this many offers per issue. */
const MAX_OFFERS = 5;

/**
 * Null when there is nothing to show. With AI unusable (`meaning: false`) the hints are word matches,
 * which Suggested guides already lists. `entries` is empty while the knowledge base is off.
 */
export function buildAiHelp(
  hints: IssueHintsResult | null,
  entries: ReadonlyMap<string, EntryOption>,
  categories: ReadonlyMap<string, IssueCategory>,
): AiHelp | null {
  if (!hints?.meaning) return null;
  const guides = hints.knownFixes.slice(0, AI_GUIDES_SHOWN).flatMap((fix) => {
    const entry = entries.get(fix.entryId);
    const category = entry && categories.get(entry.categoryId);
    if (!entry || !category) return [];
    return [
      {
        id: entry.id,
        name: fix.name,
        categoryId: category.id,
        categoryName: category.name,
        hours: entry.typicalHours ?? entry.estimatedHours,
        uses: 0,
        match: fix.match,
      },
    ];
  });
  const { alreadyListed, repeat } = hints;
  return guides.length || alreadyListed.length || repeat.length ? { guides, alreadyListed, repeat } : null;
}

/** One issue's offers (spec 0044, AC-38): the AI card's guides first, then the word matches, no guide twice. */
export function buildOffers(aiIds: readonly string[], wordIds: readonly string[]): FixOffer[] {
  return [...new Set([...aiIds, ...wordIds])].slice(0, MAX_OFFERS).map((entryId, index) => ({
    entryId,
    rank: index + 1,
    source: aiIds.includes(entryId) ? 'AI' : 'WORD_SEARCH',
    surface: 'AI_TYPING',
  }));
}

export interface BuildPayloadContext {
  truck: NewTicketTruck;
  garageName: string;
  options: NewTicketOptions;
  confirmOdometerJump?: boolean;
  referralId?: string;
  /** The guides shown for each issue draft id (spec 0044, AC-38). */
  offers?: ReadonlyMap<string, FixOffer[]>;
}

const MARK_DAY = {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
} as const;

/** "Dec 14", with the year when it isn't this year (Asia/Manila), for the driver marks. */
export function markDate(iso: string, now: Date): string {
  const year = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      year: "numeric",
    }).format(d);
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", MARK_DAY).format(date);
  return year(date) === year(now) ? day : `${day}, ${year(date)}`;
}

/**
 * Spec 0052, AC-43: the source mark next to a driver's name, by driver id. The matched BMS driver
 * reads "last trip, Dec 14", the last ticket's driver "drove it last, repair Nov 2"; one person
 * who is both gets only the newer mark.
 */
export function driverMarks(
  answer: LastDriverAnswer | null,
  now: Date,
): Map<string, string> {
  const marks = new Map<string, string>();
  if (!answer) return marks;
  const { lastTrip, lastTicket } = answer;
  const tripId = lastTrip?.driverId ?? null;
  if (
    lastTicket &&
    !(tripId === lastTicket.driverId && answer.prefill === "LAST_TRIP")
  ) {
    marks.set(
      lastTicket.driverId,
      `drove it last, repair ${markDate(lastTicket.at, now)}`,
    );
  }
  if (
    lastTrip &&
    tripId &&
    !(tripId === lastTicket?.driverId && answer.prefill !== "LAST_TRIP")
  ) {
    marks.set(tripId, `last trip, ${markDate(lastTrip.endedAt, now)}`);
  }
  return marks;
}

/**
 * Spec 0052, AC-42: what an empty, untouched driver starts at. A matched trip driver or the last
 * ticket's driver is picked; an unmatched BMS driver opens Add new driver with BMS's name and
 * license (empty when BMS has none, since VRMS needs one).
 */
export function applyDriverPrefill(
  values: NewTicketFormState,
  answer: LastDriverAnswer,
): NewTicketFormState {
  if (values.driverTouched || values.driverId || values.addingDriver)
    return values;
  const { lastTrip, lastTicket } = answer;
  if (answer.prefill === "LAST_TRIP" && lastTrip) {
    if (lastTrip.driverId)
      return {
        ...values,
        driverId: lastTrip.driverId,
        driverLabel: lastTrip.name,
      };
    return {
      ...values,
      addingDriver: true,
      newDriverName: lastTrip.name,
      newDriverLicense: lastTrip.licenseNumber ?? "",
      fromBmsTrip: lastTrip.bookingNumber,
    };
  }
  if (answer.prefill === "LAST_TICKET" && lastTicket) {
    return {
      ...values,
      driverId: lastTicket.driverId,
      driverLabel: lastTicket.name,
    };
  }
  return values;
}

/** Builds the POST /vrms/repairs body per spec 0016 + spec 0048 (optional dueAt only for Custom). */
export function buildCreatePayload(values: NewTicketFormState, ctx: BuildPayloadContext): NewTicketCreatePayload {
  const customDate =
    values.dueMode === 'custom' && ctx.options.canSetDueDate
      ? customDueToDate(values.customDay, values.customTime)
      : null;

  return {
    vehiclePlate: ctx.truck.plateNumber,
    ...(values.addingDriver
      ? {
          newDriver: {
            name: values.newDriverName.trim(),
            licenseNumber: values.newDriverLicense.trim().toUpperCase(),
            ...(values.fromBmsTrip ? { fromBmsTrip: values.fromBmsTrip } : {}),
          },
        }
      : values.driverId
        ? { driverId: values.driverId }
        : {}),
    accountType: values.accountType,
    ...(values.accountType === 'CORPORATE' && values.corporationId
      ? { corporationId: values.corporationId }
      : {}),
    garageLocation: ctx.garageName,
    odometerReading: Number(values.odometerReading.trim()),
    ...(ctx.confirmOdometerJump ? { confirmOdometerJump: true } : {}),
    ...(ctx.referralId ? { referralId: ctx.referralId } : {}),
    mechanics: ctx.options.canAssign ? values.mechanicIds.map((id) => ({ id })) : [],
    priority: values.priority,
    issues: values.issues.map((issue) => ({
      categoryId: issue.categoryId,
      rootCause: issue.rootCause,
      ...(issue.description.trim() ? { description: issue.description.trim() } : {}),
      ...(issue.knowledgeEntryId ? { knowledgeEntryId: issue.knowledgeEntryId } : {}),
      ...(ctx.offers?.get(issue.id)?.length ? { offers: ctx.offers.get(issue.id) } : {}),
    })),
    ...(customDate ? { dueAt: customDate.toISOString() } : {}),
  };
}

/**
 * Spec 0048, AC-18: a saved draft as the form takes it back: a truck that left the fleet is cleared,
 * a truck now in repair goes back to step 1, and a passed custom due date is dropped, each with a note.
 */
export function restoreDraft(
  draft: { step: NewTicketStep; values: NewTicketFormState },
  trucks: NewTicketTruck[],
  nowMs: number,
): { values: NewTicketFormState; step: NewTicketStep; note: string | null } {
  const notes: string[] = [];
  const values: NewTicketFormState = {
    ...createInitialFormState(draft.values.garageId),
    ...draft.values,
    issues: draft.values.issues?.length > 0 ? draft.values.issues : [createEmptyIssue()],
  };
  let step = draft.step;

  if (values.vehicleId) {
    const truck = trucks.find((t) => t.id === values.vehicleId);
    if (!truck) {
      values.vehicleId = '';
      notes.push('The truck in your draft is no longer in the fleet list.');
      step = 1;
    } else if (truck.openTicket) {
      notes.push(`${truck.plateNumber} is now in repair (${truck.openTicket.repairNumber}).`);
      step = 1;
    }
  }

  if (values.dueMode === 'custom') {
    const dt = customDueToDate(values.customDay, values.customTime);
    if (!dt || dt.getTime() <= nowMs) {
      values.dueMode = 'priority';
      values.customDay = '';
      values.customTime = '';
      notes.push('The custom due date from your draft had passed and was cleared.');
    }
  }

  return { values, step, note: notes.length > 0 ? notes.join(' ') : null };
}
