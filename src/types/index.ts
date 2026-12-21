/**
 * A role code from welinc-auth's catalog: a built in role or a custom `C_` role (suite spec 0018
 * child 0002, AC-34). Names come from `GET /auth/systems` through `src/lib/roles.ts`.
 */
export type UserRole = string;
export type SystemType = 'VRMS' | 'VMMS' | 'BMS' | 'SHARED';

/** One role in a system's catalog, from `GET /auth/systems` (spec 0004, AC-16). */
export interface CatalogRole {
  code: string;
  name: string;
  description: string;
  isSystemAdmin: boolean;
  /** Suite spec 0018: false for a custom role a suite admin made. */
  builtIn: boolean;
}

/** One system from `GET /auth/systems`, roles in display order (spec 0004, AC-16). */
export interface SystemView {
  code: Exclude<SystemType, 'SHARED'>;
  name: string;
  webAddress: string | null;
  maxRolesPerUser: number | null;
  roles: CatalogRole[];
}

export interface UserRoleAssignment {
  role: UserRole;
  system: SystemType;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  system: SystemType;
  roles?: UserRoleAssignment[];
  /** Every system the user holds, from welinc-auth (spec 0007, AC-8). */
  systems: string[];
  /**
   * Spec 0027 step 6a: the role codes held in each of `systems`, catalog order. Display only (the
   * switcher's tags): never read for access. `[]` from an older welinc-auth.
   */
  systemRoles: SystemRoles[];
  /** Spec 0027 step 6a: a suite admin (the switcher's Suite management card). Display only. */
  suiteAdmin: boolean;
}

/** One `user.systemRoles` entry (spec 0027, step 6a). */
export interface SystemRoles {
  system: string;
  roles: string[];
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  /** False until a setup or reset code was used (suite spec 0009, AC-22). */
  passwordSet: boolean;
  isActive: boolean;
  isLocked: boolean;
  lockedAt: string | null;
  createdAt: string;
  updatedAt: string;
  roles: UserRoleAssignment[];
  contact?: string | null;
}

/**
 * One person on the Users page: VRMS's copy of welinc-auth's directory, from `GET /vrms/people`
 * (suite spec 0014, task 13a). Everyone holding a VRMS role, permanent or temporary; an erased
 * person is never listed. Lock, setup and email state live on the portal's person page.
 */
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  /** welinc-auth's stored picture path, relative to the gateway, or null. */
  picture: string | null;
  roles: UserRoleAssignment[];
  /** The VRMS role codes held through a temporary grant (a subset of `roles`). */
  temporaryRoles: UserRole[];
  isActive: boolean;
  /** Deleted at welinc-auth and in the grace period: restorable from the portal. */
  deleted: boolean;
  /** Spec 0046: held to the garages they handle. Absent on an older backend, read as false. */
  limited?: boolean;
  /** Spec 0046: the garages they handle, by name. Absent on an older backend, read as none. */
  garages?: { id: string; name: string }[];
  /** Spec 0050, AC-27: last authenticated VRMS request (coarse to 10 minutes); null when never, absent on an older backend. */
  lastActiveAt?: string | null;
  /** Spec 0050, AC-27: when the active or deleted state last changed; null when unknown. */
  statusChangedAt?: string | null;
}

/** Spec 0010. Open is every status except CLOSED and CANCELLED (lib/repairStatus.ts). */
export type RepairStatus =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'FOR_VERIFICATION'
  | 'OUTSOURCED'
  | 'PENDING_APPROVAL'
  | 'CLOSED'
  | 'CANCELLED';
/** VMMS's values, copied by the fleet sync (spec 0029, AC-4). */
export type VehicleStatus = 'AVAILABLE' | 'UNDER_REPAIR' | 'UNDER_MAINTENANCE';
/** Spec 0038, 0002 AC-20: OUTSOURCE is the shop's return date. Spec 0049, AC-11: HOLD, paused for a hold. */
export type DueAtSource = 'PRIORITY' | 'ISSUE_TYPE' | 'MANUAL' | 'OUTSOURCE' | 'HOLD';
export type AccountType = 'ONLINE' | 'CORPORATE';
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

/** One assigned in house mechanic, built from TicketAssignment (spec 0010, AC-5). */
export interface MechanicAssignment {
  id: string;
  name: string;
  /** Spec 0046, AC-15: the mechanic's home garage; null when none is set, absent on an older backend. */
  homeGarage?: { id: string; name: string } | null;
}

/** A step copied from the linked knowledge entry (spec 0007, AC-28). */
export interface RepairIssueStep {
  id: string;
  position: number;
  text: string;
  checkedAt: string | null;
  checkedByEmail: string | null;
  /** Spec 0023, AC-13: copied from a known fix, or added on this ticket. */
  origin: StepOrigin;
  /** Spec 0023, AC-13: set when a copied step was reworded on this ticket. */
  editedAt: string | null;
}

export type StepOrigin = 'KNOWN_FIX' | 'ADDED';

/** One issue on a ticket, as formatTicket sends it (spec 0007, AC-27). */
/** One part line of the linked guide. `usualUnitCost` comes only to cost holders. */
export interface GuidePartLine {
  id: string;
  name: string;
  quantity: number;
  partNumber: string | null;
  usualUnitCost?: number | null;
  alreadyAdded: boolean;
}

export interface RepairIssue {
  id: string;
  /** `[System] Root cause: text`. */
  description: string;
  categoryId: string | null;
  categoryName: string | null;
  knowledgeEntry: {
    id: string;
    name: string;
    /** Spec 0019, AC-15: a system change clears a known fix from another category. */
    categoryId?: string;
    status: 'DRAFT' | 'ACTIVE' | 'INACTIVE';
    safetyNotes: string | null;
    parts: string[];
    /** Median hours over 3 or more repairs, else null. */
    typicalHours: number | null;
    estimatedHours: number | null;
  } | null;
  // Spec 0044, AC-35 and AC-36: on a single ticket's linked issues only.
  knowledgeVersion?: number | null;
  knowledgeLatestVersion?: number | null;
  knowledgeHeadline?: { uses: number; label: string } | null;
  knowledgeUnsafe?: { flaggedAt: string; note: string | null } | null;
  knowledgeParts?: GuidePartLine[];
  /** Spec 0023, AC-6: the checklist lock the Edit steps dialog sends back. */
  checklistVersion: number;
  steps: RepairIssueStep[];
  /** "What fixed it", saved on the move to For verification (AC-31). */
  resolutionNote: string | null;
  hoursSpent: number | null;
  followedKnownFix: boolean | null;
  resolvedAt: string | null;
  fixNote?: FixNote;
}

/** The AI's tidy wording beside the mechanic's note, and the verifier's pick (spec 0042, AC-21 to AC-24). */
export interface FixNote {
  original: string | null;
  tidy: string | null;
  tidyState: 'NONE' | 'WAITING' | 'READY' | 'USED' | 'EDITED' | 'ORIGINAL_KEPT' | 'FAILED';
  checked: string | null;
  checkedBy: { id: string | null; name: string | null } | null;
  checkedAt: string | null;
}

/** One issue's "What fixed it" on the move to For verification (spec 0007, AC-31). */
export interface IssueResolution {
  issueId: string;
  resolutionNote?: string;
  hoursSpent?: number;
  followedKnownFix?: boolean;
}

/** One issue as the repair form sends it (spec 0007, AC-26). */
export interface CreateRepairIssue {
  /** An active IssueCategory, shown as System. */
  categoryId: string;
  rootCause: string;
  /** Left out when blank and a common issue is picked: the server uses its name (spec 0016, AC-5). */
  description?: string;
  /** The picked common issue; left out for Other. */
  knowledgeEntryId?: string;
  /** The guides the typing hints showed (spec 0042, AC-15). */
  offers?: import('../lib/api/aiApi').FixOffer[];
}

export interface RepairPart {
  id: string;
  description: string;
  unitCost: number;
  quantity: number;
  subtotal: number;
  /** The guide's part line this row came from (spec 0044, AC-24). */
  knowledgeEntryPartId?: string | null;
  /** The Parts list value it is; null when typed and not on the list (spec 0051, AC-12). */
  partId?: string | null;
}

/** What the caller may do on one ticket, computed by the server (spec 0011, AC-12a). */
export interface TicketCan {
  work: boolean;
  administer: boolean;
  /** Verify or return to mechanic; false on a ticket the caller is assigned to (spec 0014, AC-13). */
  verify: boolean;
  editCosts: boolean;
  unlock: boolean;
  /** Add, remove or swap mechanics on any open ticket (spec 0016, AC-16; spec 0019, AC-9). */
  assign: boolean;
  /** Edit the details and issues after create (ticket.edit, spec 0019, AC-1). */
  edit: boolean;
  /** Add, reword, remove and reorder an issue's steps (ticket.checklist.edit, spec 0023, AC-2). */
  editChecklist: boolean;
  /** Change the due date by hand or put it back to automatic (ticket.due_date.edit, spec 0030, AC-8); open tickets only. */
  editDueDate: boolean;
  /** Send it to an outside shop (ticket.outsource, a sendable status; spec 0038, 0002 AC-15). */
  outsource?: boolean;
  /** Bring it back in house (ticket.outsource, status Outsourced; spec 0038, 0002 AC-29). */
  bringBack?: boolean;
  /** Correct the outside shop cost after the shop closed, while unlocked (spec 0038, 0003 AC-39); single ticket answers only. */
  editShopCost?: boolean;
}

/** One status move the server lets this caller make now (spec 0014, AC-13). */
export interface TicketMove {
  to: RepairStatus;
  label: string;
  kind: 'forward' | 'back' | 'cancel';
  /** What the move's dialog must collect; resolutions only while the knowledge base is on. */
  needs: 'resolutions' | 'remarks' | 'cancellationReason' | 'costs' | null;
  /** Spec 0018: a photo the move needs that can't be added inside its dialog; fix it first. */
  blockedBy?: 'beforePhoto' | 'afterPhoto' | null;
}

/** The newest Return to mechanic still in force (spec 0014, AC-14). */
export interface TicketRejection {
  remarks: string;
  byName: string;
  /** ISO instant. */
  at: string;
}

/** Spec 0029 (child 0003), AC-18: a BMS request to hurry the repair for one Job Order. */
export interface ExpediteRequest {
  id: string;
  jobOrderNumber: string;
  reason: string;
  /** YYYY-MM-DD, or null when BMS gave no date. */
  neededBy: string | null;
  receivedAt: string;
  repairTicketId: string;
  repairNumber: string;
  vehiclePlate: string;
  ticketPriority: PriorityLevel;
}

/** Spec 0034: a mechanic's waiting request to hand a ticket off (AC-4). */
export interface TransferRequest {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  /** The requester's mechanic row. */
  requester: MechanicAssignment;
  requestedByUserId: string;
  reason: { id: string; name: string };
  note: string | null;
  suggestedMechanic: MechanicAssignment | null;
  createdAt: string;
  /** Holds ticket.assign and isn't the requester (AC-5, AC-10). */
  canDecide: boolean;
  /** The requester (AC-7). */
  canWithdraw: boolean;
}

export type HoldDecision = 'PENDING' | 'CONFIRMED' | 'REJECTED';

/** Spec 0049, AC-20: the open hold on a list row. */
export interface HoldShort {
  reasonName: string;
  /** Not on list rows yet; "Parts late" needs it, else the row says "Hold past its date". */
  reasonCode?: string | null;
  startedAt: string;
  expectedAt: string;
  decision: HoldDecision;
  /** Past its expected date (AC-14). */
  late: boolean;
}

export interface HoldPart {
  id: string;
  name: string;
  quantity: number;
  supplier: string | null;
  /** The Parts list value it is (spec 0051, AC-12). */
  partId?: string | null;
}

/** Spec 0049: the open hold on the single ticket answer, with what the caller may do. */
export interface HoldDetail extends HoldShort {
  id: string;
  /** `parts`, `approval`, `tool`, `other`, or null for a reason an Admin added. */
  reasonCode: string | null;
  note: string | null;
  requestedByName: string;
  parts: HoldPart[];
  /** Confirm and Reject (AC-9). */
  canConfirm: boolean;
  /** Resume (AC-10). */
  canResume: boolean;
  /** Change date (AC-13). */
  canChangeDate: boolean;
}

/** Spec 0049, AC-17: an ended hold nobody decided; sent only to someone who may decide it. */
export interface HoldToDecide {
  id: string;
  reasonName: string;
  startedAt: string;
  endedAt: string | null;
  requestedByName: string;
}

/** Spec 0029 (child 0005), AC-28. */
export interface TicketLink {
  id: string;
  repairNumber: string;
}

/** Spec 0029 (child 0005), AC-28: VMMS decides whether to retire a truck closed beyond repair. */
export interface TicketRetirement {
  /** CANCELLED: an Admin dismissed the request before VMMS answered. */
  status: 'WAITING' | 'APPROVED' | 'DECLINED' | 'CANCELLED';
  reason: string;
  /** Optional, pesos: what fixing the truck would cost. */
  estimatedRepairCost: number | null;
  decisionReason: string | null;
  decidedAt: string | null;
}

export interface RepairTicket {
  id: string;
  repairNumber: string;
  /** Spec 0029, AC-16: VRMS's own vehicle id, for the Upcoming trips card. */
  vehicleId?: string;
  vehiclePlate: string;
  vehicleModel?: string;
  /** Null on a ticket opened from a VMMS referral (spec 0029, AC-12): show `driverLabel()`. */
  driverName: string | null;
  /** Spec 0019, AC-4: the details edit compares it to tell a swap from the same driver. */
  driverId?: string | null;
  /** Spec 0029, AC-12: the VMMS work order a ticket was opened from, else null. */
  fromVmmsWorkOrder?: string | null;
  /** Spec 0029, AC-35: open, and VMMS removed its truck. The Admin cancels it, or VMMS adds the truck back. */
  truckRemoved?: boolean;
  /** Spec 0029 (child 0005), AC-30: what the VMMS referral came from; null when not from VMMS. */
  fromVmmsSource?: 'INSPECTION' | 'FUEL_ANOMALY' | null;
  /** AC-31: the reading asked for at the close, sent to VMMS on Completed. */
  closingOdometer?: number | null;
  /** AC-28: how the close ended. */
  closeOutcome?: 'REPAIRED' | 'BEYOND_REPAIR';
  /** AC-29: the close made an issue category reach the repeat count. */
  isRepeatRepair?: boolean;
  /** AC-28: the retirement request a beyond repair close sent, and VMMS's answer. */
  retirement?: TicketRetirement | null;
  /** AC-28: the ticket this one follows, after VMMS declined retiring the truck. */
  previousTicket?: TicketLink | null;
  /** AC-28: the ticket opened after VMMS declined retiring the truck. */
  followUpTicket?: TicketLink | null;
  /** Spec 0029, AC-36: the outside shop the truck went to, from VMMS's list, else null. */
  outsideShopName?: string | null;
  /** List rows only: the open outside shop job's authorized amount (pesos); null without ticket.costs.view, no open job, or no amount. */
  outsideQuote?: number | null;
  /** List rows only: who last moved the ticket into For verification; null unless FOR_VERIFICATION. */
  sentForSignOffByName?: string | null;
  issueDescription: string;
  status: RepairStatus;
  createdAt: string;
  updatedAt: string;
  lastActivityAt?: string;
  /** When the status last changed (spec 0015). */
  statusChangedAt: string;
  /** Spec 0018: when work first started; set on single ticket responses only. Decides Before or After. */
  workStartedAt?: string | null;
  /** Spec 0029, AC-18: waiting BMS expedite requests, oldest first; single ticket responses only. */
  expediteRequests?: ExpediteRequest[];
  /** Spec 0033, AC-10: the truck is linked to VMMS; single ticket responses only. */
  truckInVmms?: boolean;
  /** Spec 0033, AC-9: set only while the latest status move is an Admin override. */
  override?: { byName: string; at: string; reason: string; from: RepairStatus | null } | null;
  /** Spec 0033, AC-5: closed by an Admin override, so nobody verified it. */
  closedByOverride?: boolean;
  closedByOverrideName?: string | null;
  /** Spec 0033, AC-12: the truck is still in the active fleet; single ticket responses only. */
  truckInFleet?: boolean;
  /** Spec 0033, AC-12: the truck's other open ticket, set only on a finished ticket for someone who can override. */
  vehicleOpenTicket?: { id: string; repairNumber: string } | null;
  /** Set on the move to Closed or Cancelled. */
  closedAt?: string | null;
  totalCost?: number | null;
  accountType?: AccountType | null;
  corporation?: string | null;
  /** Spec 0046: the ticket's garage object beside `garageLocation`. */
  garage?: { id: string; name: string };
  garageLocation?: string;
  odometerReading?: number;
  mechanics?: MechanicAssignment[];
  priority?: PriorityLevel;
  issues?: RepairIssue[];
  /** Set on create from priority and issue times (spec 0030); empty only on old tickets before the backfill. */
  dueAt?: string | null;
  dueAtSource?: DueAtSource | null;
  /** When the ticket turns Due soon (spec 0030, AC-11); null when closed, cancelled or undated. */
  dueSoonAt?: string | null;
  reportedByName?: string | null;
  /** Who closed (verified) the ticket, and when. */
  verifiedByName?: string | null;
  verifiedAt?: string | null;
  /** Spec 0019, AC-19: the last edit after create, and who made it. Null until someone edits. */
  editedAt?: string | null;
  editedByName?: string | null;
  remarks?: string;
  cancellationReason?: string;
  laborCost?: number | null;
  partsCost?: number | null;
  /** What the outside shops charged, part of the total (spec 0038, AC-6); with the cost record only. */
  outsourcedCost?: number | null;
  isLumpSum?: boolean;
  isUnlocked?: boolean;
  unlockReason?: string;
  driverIsVerified?: boolean;
  repairParts?: RepairPart[];
  /** An open ticket assigned to a mechanic who is no longer active (spec 0011, AC-34). */
  hasInactiveMechanic?: boolean;
  /** Spec 0019, AC-13: how many mechanics are on the ticket. */
  mechanicCount?: number;
  /** In progress or on hold with no active mechanic assigned (spec 0011, AC-34). */
  needsMechanic?: boolean;
  can: TicketCan;
  /** Single ticket responses only; the page offers these and nothing else (spec 0014, AC-13). */
  moves?: TicketMove[];
  /** Single ticket responses only (spec 0014, AC-14). */
  lastRejection?: TicketRejection | null;
  /** Spec 0034, AC-4: the waiting transfer request, single ticket responses only. */
  transferRequest?: TransferRequest | null;
  /** Spec 0034, AC-1: the caller may ask to hand this ticket off (single ticket responses only). */
  canRequestTransfer?: boolean;
  /** Spec 0049: the open hold (list rows carry the short form). */
  hold?: HoldDetail | HoldShort | null;
  /** Spec 0049, AC-17: an ended undecided hold, for approvers (single ticket responses only). */
  holdToDecide?: HoldToDecide | null;
  /** Spec 0049, AC-18: hold part lines waiting to be added (single ticket responses only). */
  holdPartsToAdd?: number;
  /** Spec 0034, AC-4: the "Transfer requested" marker on list and dashboard rows. */
  transferPending?: boolean;
  /** Spec 0038, 0004 AC-47: Pending approval rows only: who closed the shop job. */
  outsourceClosedByUserId?: string | null;
  /** Spec 0037, AC-15: only on the repair list: someone else changed it since this person last opened it. */
  changedSinceSeen?: boolean;
  /** Spec 0038, 0002 AC-22: the open outside shop job (single ticket responses only). */
  outsourceJob?: OutsourceJob | null;
  /** Spec 0038: how many trips to a shop this ticket has had, open or ended. */
  outsourceJobCount?: number;
  /** Spec 0039, AC-25: the server's review checks; sent at For verification and after close. */
  verifyChecks?: VerifyChecks;
  /** Spec 0039, AC-31: the ticket's time log; not sent until the time log is built. */
  timeLog?: TicketTimeLog;
}

/** Spec 0039, AC-25: a thing the review panel shows as one amber pill. Time flags join once spec 0039 is built. */
export type VerifyFlag =
  | 'STEPS_NOT_TICKED'
  | 'NO_FIX_NOTE'
  | 'NO_AFTER_PHOTO'
  | 'OVER_USUAL'
  | 'UNDER_USUAL'
  | 'TYPED_MORE'
  | 'TYPED_LESS'
  | 'NO_TIME_LOGGED';

export interface VerifyIssueChecks {
  issueId: string;
  flags: VerifyFlag[];
  stepsTotal: number;
  stepsUnticked: number;
  firstUntickedStep: string | null;
  hasFixNote: boolean;
  loggedHours?: number | null;
  usualHours?: number | null;
  enteredHours?: number | null;
}

export interface VerifyChecks {
  /** Every pill: the ticket's flags plus all issues' flags. */
  count: number;
  flags: VerifyFlag[];
  afterPhotoCount: number;
  issues: VerifyIssueChecks[];
}

export type TimeEntrySource = 'PHONE' | 'WEB' | 'SYSTEM' | 'CHIEF';

export interface TicketTimeEntryMarks {
  web: boolean;
  offline: boolean;
  adjusted: boolean;
  backdated: boolean;
  autoStoppedAt: string | null;
  corrected: { at: string; byName: string } | null;
  removed: { at: string; byName: string; reason: string } | null;
}

export interface TicketTimeEntry {
  id: string;
  mechanicId: string;
  mechanicName: string;
  startedAt: string;
  endedAt: string | null;
  seconds: number;
  startSource: TimeEntrySource;
  endSource: TimeEntrySource | null;
  endReason: string | null;
  marks: TicketTimeEntryMarks;
}

export interface TicketTimePerson {
  mechanicId: string;
  name: string;
  isMe: boolean;
  seconds: number;
  running: boolean;
  runningSince: string | null;
  lastEndedAt: string | null;
}

/** Spec 0039, AC-31: the ticket's mechanic time log; omitted by servers before spec 0039. */
export interface TicketTimeLog {
  asOf: string;
  entries: TicketTimeEntry[];
  totals: {
    allSeconds: number;
    perPerson: TicketTimePerson[];
  };
  mineSeconds: number;
  myRunningEntryId: string | null;
  suggestedHours?: { issueId: string; hours: number }[];
  can: { clock: boolean; manage: boolean };
}

export interface ClockSwitched {
  entryId: string;
  ticketId: string;
  plate: string;
}

/** Spec 0038, 0004 AC-41: outsource.approvalThreshold (PHP) and outsource.overAuthorizedPercent. */
export interface OutsourceApprovalPolicy {
  threshold: number;
  overAuthorizedPercent: number;
}

export type ApprovalRule = 'THRESHOLD' | 'OVER_AUTHORIZED' | 'BOTH';

export type OutsourceJobState = 'AT_SHOP' | 'AWAITING_APPROVAL' | 'CLOSED' | 'PULLED_BACK' | 'CANCELLED';

/** Spec 0038: one trip to an outside shop. Money is null unless `moneyVisible` (AC-3). */
export interface OutsourceJob {
  id: string;
  /** The stored job order PDF (an attachment), or null while it isn't ready (0002 AC-26). */
  jobOrderId: string | null;
  jobOrderNumber: string;
  sequence: number;
  state: OutsourceJobState;
  vmmsProviderId: string;
  shopName: string;
  reasonName: string;
  reasonNote: string | null;
  freeMechanicsAtSend: number;
  workRequested: string;
  sentAt: string;
  expectedAt: string;
  sentByUserId: string;
  sentByName: string;
  moneyVisible: boolean;
  authorizedAmount: number | null;
  finalCost: number | null;
  /** 0003 AC-34: the approval settings for the close preview; with the money only. */
  approvalPolicy: OutsourceApprovalPolicy | null;
  /** 0004 AC-42: the caller holds the approval key and the job waits (the server still refuses the closer). */
  canApprove: boolean;
  /** 0004 AC-44: nobody but the closer can approve it. */
  noOtherApprover: boolean;
  returnedAt: string | null;
  inspectionNote: string | null;
  closedByUserId: string | null;
  closedByName: string | null;
  closeSubmittedAt: string | null;
  approvalRule: ApprovalRule | null;
  approvedByName: string | null;
  approvedAt: string | null;
  returnedCount: number;
  lastReturnReason: string | null;
  endedAt: string | null;
  endReason: string | null;
}

export interface CreateRepairPayload {
  vehiclePlate: string;
  /** Exactly one of driverId and newDriver (spec 0016, AC-6); neither for a VMMS referral (spec 0029). */
  driverId?: string;
  /** `fromBmsTrip`: the BMS booking the name came from, for the audit note only (spec 0052, AC-45). */
  newDriver?: { name: string; licenseNumber: string; fromBmsTrip?: string };
  accountType: AccountType;
  /** An active value of the corporation list; sent with CORPORATE only. */
  corporationId?: string;
  garageLocation: string;
  odometerReading: number;
  /** The reading is right although it jumps far above the last one (spec 0016, AC-7). */
  confirmOdometerJump?: boolean;
  /** In house mechanics by Mechanic id (spec 0010, AC-12). Empty or left out: the ticket starts Open (spec 0016, AC-1). */
  mechanics?: { id: string }[];
  priority: PriorityLevel;
  issues: CreateRepairIssue[];
  /** Spec 0029, AC-8: the VMMS referral the ticket is opened from. */
  referralId?: string;
}

/** A closed ticket as `GET /vrms/repairs/history` sends it (spec 0003). Mechanics get no `totalCost`. */
export type RepairHistoryRow = Pick<
  RepairTicket,
  | 'id'
  | 'repairNumber'
  | 'status'
  | 'vehiclePlate'
  | 'vehicleModel'
  | 'driverName'
  | 'garageLocation'
  | 'createdAt'
  | 'updatedAt'
  | 'cancellationReason'
  | 'isUnlocked'
  | 'totalCost'
> &
  // List board r1: the history table names the issue and who did it, like the repair list
  Partial<Pick<RepairTicket, 'issueDescription' | 'mechanics'>> & {
  closedAt: string | null;
  /** Feature 23: who verified and when; null on a cancelled ticket. */
  verifiedByName: string | null;
  verifiedAt: string | null;
  /** Spec 0033, AC-5: closed by an Admin override, and that Admin's name. */
  closedByOverride: boolean;
  closedByOverrideName: string | null;
  /** Spec 0036, AC-8: the plate opens the truck history. */
  vehicleId: string;
};

/** Totals over every row that matches the filters, not just the page. `spend` is null for mechanics. */
export interface RepairHistorySummary {
  /** Closed plus cancelled. */
  finished: number;
  closed: number;
  cancelled: number;
  spend: number | null;
}

/** One changed field. Values are raw strings ("IN_PROGRESS", "1200.00", "true") or null; the UI formats them. */
export interface AuditChange {
  field: string;
  before: string | null;
  after: string | null;
}

/** One audit timeline event (spec 0003, spec 0010). `actor` is null for a system event. */
export interface AuditEvent {
  id: string;
  type: string;
  /** Spec 0021, AC-8: STATUS, ASSIGNMENT, EDITS, COSTS, FILES, CHECKLIST or KNOWLEDGE; null outside the catalog. */
  category: string | null;
  at: string;
  actor: { id: string | null; name: string | null; email: string | null; role: string | null } | null;
  /** Null only for a row about no ticket: a VMMS referral rejection or its message (spec 0029). */
  ticket: { id: string; repairNumber: string } | null;
  changes: AuditChange[];
  /** A reason or comment: the cancel reason, the unlock reason, or the remarks sent with a move. */
  note: string | null;
  /** The ticket timeline only: the actor has deleted their account since (a "Deleted account" tag). */
  actorDeleted?: true;
}
