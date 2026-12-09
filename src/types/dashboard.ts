// The response of `GET /vrms/dashboard` (spec 0047, "Response shape"). A section is present only when the
// caller's keys allow it, and answers `{ error: true }` when it failed to build.

export interface DashboardSectionError {
  error: true;
}

export type DashboardSection<T> = T | DashboardSectionError;

export interface DashboardGarageRow {
  id: string;
  name: string;
  free: number;
  size: number;
  parts: { late: number; waiting: number; working: number; signoff: number };
  /** Counts by status behind the Waiting and Being worked on parts, late trucks left out. */
  breakdown: { noMechanic: number; notStarted: number; inRepair: number; onHold: number; outside: number };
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
  | 'quote'
  | 'approval'
  | 'costs'
  | 'signoff'
  | 'handoff'
  | 'noMechanic';

export interface DashboardNeedRow {
  ticketId: string | null;
  referralId: string | null;
  plate: string;
  garageName: string;
  kind: DashboardNeedKind;
  text: string;
  since: string;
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
  plate: string;
  model: string;
}

export interface DashboardOnNow extends DashboardTruck {
  issue: string;
  dueAt: string | null;
  stepsDone: number;
  stepsTotal: number;
  /** The running time entry's start; null when no clock runs (this is then the next truck to start). */
  startedAt: string | null;
  sentBack: boolean;
}

export interface DashboardOpenTruck extends DashboardTruck {
  group: 'sentBack' | 'inProgress' | 'notStarted';
  /** The Chief's reason, on a sent back truck. */
  reason: string | null;
  steps: number;
  dueAt: string | null;
}

export interface DashboardMyWork {
  onNow: DashboardOnNow | null;
  otherTrucks: {
    open: DashboardOpenTruck[];
    withChief: (DashboardTruck & { since: string })[];
    signedOff: (DashboardTruck & { issue: string; closedAt: string })[];
    signedOffMore: number;
    monthCount: number;
  };
  week: { totalMinutes: number; days: { day: string; minutes: number }[] };
  guides: { id: string; title: string; plate: string; used: number }[];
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
