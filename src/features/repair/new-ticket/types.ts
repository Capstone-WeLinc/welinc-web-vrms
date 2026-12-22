import type { AccountType, CreateRepairPayload, PriorityLevel, RepairStatus } from '../../../types';
import type { UpcomingTrip } from '../../../lib/api/expediteApi';
import type { GarageOption, RecurringIssue, VehicleSummary } from '../../../lib/api/vrmsConfigApi';

// Response shapes of VRMS spec 0048's read routes and the create body.

/** GET /vrms/repairs/new/options */
export interface NewTicketOptions {
  priorityHours: Record<PriorityLevel, number>;
  maxIssueHours: number;
  /** Garage shift end in minutes from midnight Asia/Manila (e.g. 1080 = 18:00). */
  shiftEnd: number;
  canSetDueDate: boolean;
  canAssign: boolean;
}

export interface NewTicketTruckOpenTicket {
  id: string;
  repairNumber: string;
  repairStatus: RepairStatus;
}

/** GET /vrms/repairs/new/trucks */
export interface NewTicketTruck {
  id: string;
  plateNumber: string;
  make: string | null;
  model: string;
  homeGarage: GarageOption | null;
  /** Null for a truck outside a limited caller's garages (spec 0046). */
  lastOdometer: number | null;
  openTicket: NewTicketTruckOpenTicket | null;
}

/** GET /vrms/repairs/new/trips?garageId= */
export interface NewTicketTruckTrip {
  vehicleId: string;
  available: boolean;
  next: UpcomingTrip | null;
  countThisWeek: number;
}

export interface RecentRepairItem {
  closedAt: string | null;
  repairNumber: string;
  work: string;
  categoryIds: string[];
  mechanics: string[];
}

export interface WidenedOpenTicket {
  id: string;
  repairNumber: string;
  repairStatus: RepairStatus;
  priority: PriorityLevel;
  dueAt: string | null;
  /** Each issue's category name. */
  issues: string[];
  mechanics: string[];
}

export interface CommonIssueItem {
  knowledgeEntryId: string;
  name: string;
  categoryId: string;
  count: number;
}

export interface ExtendedRecurringIssue extends RecurringIssue {
  lastTicketId: string;
  lastMechanics: { id: string; name: string }[];
}

/** GET /vrms/vehicles/:id/summary (extended by spec 0048) */
export interface NewTicketVehicleSummary extends Omit<VehicleSummary, 'openTicket' | 'recurringIssues'> {
  recentRepairs: RecentRepairItem[];
  openTicket: WidenedOpenTicket | null;
  commonIssues: CommonIssueItem[];
  recurringIssues: ExtendedRecurringIssue[];
}

/** GET /vrms/new-ticket/last-driver (spec 0052, AC-37) */
export interface LastDriverAnswer {
  bms: "OK" | "UNAVAILABLE" | "NOT_LINKED";
  lastTrip: {
    driverId: string | null;
    name: string;
    licenseNumber: string | null;
    endedAt: string;
    bookingNumber: string;
  } | null;
  lastTicket: {
    driverId: string;
    name: string;
    licenseNumber: string;
    at: string;
    repairNumber: string;
  } | null;
  prefill: "LAST_TRIP" | "LAST_TICKET" | null;
}

export interface AssigneeRightNow {
  state: 'AVAILABLE' | 'ON_TICKET';
  plate: string | null;
  repairNumber: string | null;
  dueAt: string | null;
}

export interface AssigneeOpenJob {
  repairNumber: string;
  plate: string;
  work: string;
  dueAt: string | null;
}

export interface AssigneeFixCount {
  categoryId: string;
  count: number;
}

export interface AssigneeLatestFix {
  work: string;
  closedAt: string;
  categoryId: string;
}

/** GET /vrms/repairs/new/assignees */
export interface NewTicketAssignee {
  id: string;
  name: string;
  /** The mechanic's email (lowercased); absent from an older backend, null with no login. */
  email?: string | null;
  /** The mechanic's own garage; a search also finds people from other garages. */
  homeGarage?: { id: string; name: string } | null;
  rightNow: AssigneeRightNow;
  openJobs: AssigneeOpenJob[];
  fixes90: AssigneeFixCount[];
  latestFixes: AssigneeLatestFix[];
  lastOnTruck: { closedAt: string; work: string } | null;
}

/** POST /vrms/repairs (spec 0016 body plus optional dueAt from spec 0048) */
export interface NewTicketCreatePayload extends CreateRepairPayload {
  dueAt?: string;
}

/** Guide match shown in step 2's Suggested guides panel (from /vrms/knowledge/search). */
export interface GuideMatchItem {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  hours: number | null;
  /** Closed repairs in the last 12 months that used the guide (spec 0051 AC-6). */
  uses: number;
}

export type NewTicketStep = 1 | 2 | 3;

export interface NewTicketIssueDraft {
  id: string;
  description: string;
  knowledgeEntryId: string;
  categoryId: string;
  rootCause: string;
}

export interface NewTicketFormState {
  /** The VMMS referral the form was opened from, kept so a restored draft still answers it. */
  referralId?: string;
  /** Selected garage id, or '' when "All garages" is chosen before picking a truck. */
  garageId: string;
  vehicleId: string;
  odometerReading: string;
  addingDriver: boolean;
  driverId: string;
  driverLabel: string;
  newDriverName: string;
  newDriverLicense: string;
  /** Spec 0052, AC-42: set once the person changes the driver, so a late BMS answer never overwrites it. */
  driverTouched?: boolean;
  /** Spec 0052, AC-45: the BMS booking whose driver filled the Add new driver fields. */
  fromBmsTrip?: string;
  issues: NewTicketIssueDraft[];
  priority: PriorityLevel;
  dueMode: 'priority' | 'custom';
  /** Asia/Manila YYYY-MM-DD while dueMode is 'custom'. */
  customDay: string;
  /** 24 hour HH:MM while dueMode is 'custom'. */
  customTime: string;
  accountType: AccountType;
  corporationId: string;
  mechanicIds: string[];
  /** False until the user manually clicks a mechanic row, so Best fit auto-selection stays live. */
  mechanicsTouched: boolean;
}
