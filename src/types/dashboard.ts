import type { RepairStatus } from './index';

// The response of `GET /vrms/dashboard` (spec 0047, "Response shape"), field for field as the server types it. A section is present only when the
// caller's keys allow it, and answers `{ error: true }` when it failed to build.

export interface DashboardSectionError {
  error: true;
}

export type DashboardSection<T> = T | DashboardSectionError;

export type DashboardPulseStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'ON_HOLD' | 'FOR_VERIFICATION' | 'OUTSOURCED';

export interface DashboardGarageRow {
  id: string;
  name: string;
  free: number;
  size: number;
  parts: { late: number; waiting: number; working: number; signoff: number };
  /** Counts by status behind each part; a late truck counts only under `late`. */
  breakdown: {
    late: Record<DashboardPulseStatus, number>;
    waiting: { OPEN: number; ASSIGNED: number };
    working: { IN_PROGRESS: number; ON_HOLD: number; OUTSOURCED: number };
    signoff: { FOR_VERIFICATION: number };
  };
  oldestSignoffAt: string | null;
}

export type DashboardGarageParts = {
  noMechanic: number;
  notStarted: number;
  inRepair: number;
  onHold: number;
  signoff: number;
  outside: number;
};

export type DashboardPulse =
  | { mode: 'garages'; total: number; garages: DashboardGarageRow[] }
  | { mode: 'garage'; total: number; late: number; parts: DashboardGarageParts; yours: ('noMechanic' | 'signoff')[] };

export interface DashboardChart {
  /** 14 Manila days, oldest first, today last. */
  days: { day: string; cameIn: number; finished: number }[];
}

export type DashboardNeedKind =
  | 'late'
  | 'bms'
  | 'vmms'
  | 'shopQuote'
  | 'approval'
  | 'costs'
  | 'signoff'
  | 'handoff'
  | 'noMechanic'
  // Spec 0049, AC-21
  | 'partsLate'
  | 'holdTooLong'
  | 'holdToConfirm';

export interface DashboardNeedRow {
  ticketId: string | null;
  referralId: string | null;
  plate: string;
  garageName: string;
  kind: DashboardNeedKind;
  text: string;
  since: string;
  /** Spec 0049, AC-21: a Hold to confirm older than `tickets.hold_confirm_hours`; its age shows amber. */
  amber?: boolean;
}

export interface DashboardNeedYou {
  total: number;
  rows: DashboardNeedRow[];
}

export interface DashboardPerson {
  userId: string;
  mechanicId: string;
  name: string;
  initials: string;
  fromGarage: string | null;
  you: boolean;
  state: 'on' | 'trucks' | 'free';
  onPlate: string | null;
  /** Other trucks held besides the one on now. */
  more: number;
  trucks: number;
}

export interface DashboardTeam {
  people: DashboardPerson[];
}

export interface DashboardTruck {
  ticketId: string;
  repairNumber: string;
  plate: string;
  model: string;
  issue: string;
}

export interface DashboardOnNow extends DashboardTruck {
  status: RepairStatus;
  dueAt: string | null;
  late: boolean;
  stepsDone: number;
  stepsTotal: number;
  /** False means this is the next truck to start; `entryId` and `startedAt` are then null. */
  running: boolean;
  entryId: string | null;
  startedAt: string | null;
  sentBackReason: string | null;
  /** For the status move that starts work (it refuses without it). */
  lastUpdatedAt: string;
}

export interface DashboardOpenTruck extends DashboardTruck {
  status: RepairStatus;
  group: 'sentBack' | 'inProgress' | 'onHold' | 'notStarted';
  sentBackReason: string | null;
  stepsDone: number;
  stepsTotal: number;
  dueAt: string | null;
  late: boolean;
}

export interface DashboardMyWork {
  onNow: DashboardOnNow | null;
  otherTrucks: {
    open: DashboardOpenTruck[];
    withChief: (DashboardTruck & { since: string })[];
    signedOff: (DashboardTruck & { verifiedAt: string })[];
    signedOffMore: number;
    monthCount: number;
  };
  week: { totalMinutes: number; days: { day: string; minutes: number }[] };
  guides: { id: string; name: string; plate: string; used: number }[];
  appUrl: string | null;
}

export interface DashboardResponse {
  generatedAt: string;
  garage: { id: string; name: string } | null;
  sections: {
    pulse?: DashboardSection<DashboardPulse>;
    chart?: DashboardSection<DashboardChart>;
    needYou?: DashboardSection<DashboardNeedYou>;
    team?: DashboardSection<DashboardTeam>;
    myWork?: DashboardSection<DashboardMyWork>;
  };
}
