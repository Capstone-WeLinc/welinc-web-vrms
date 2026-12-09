import api from './axios';
import type { RepairStatus, TeamMember } from '../../types';

/** The Users page list (suite spec 0014, task 13a): every VRMS person, behind `team.manage`. */
export async function getTeam(): Promise<TeamMember[]> {
  const response = await api.get<TeamMember[]>('/vrms/people');
  return response.data;
}

export interface GarageOption {
  id: string;
  name: string;
}

export interface VehicleOption {
  id: string;
  plateNumber: string;
  model: string;
  status: string;
  /** Spec 0046, AC-19: the truck's home garage, for prefilling a new ticket; null when none is set. */
  garage?: GarageOption | null;
}

export interface MechanicOption {
  id: string;
  name: string;
  /** Spec 0040: the home garage, null when none is set, absent from an older backend. */
  garage?: GarageOption | null;
  isAvailable: boolean;
  /** Assignments on tickets in an open status (spec 0016, AC-14). */
  openCount: number | null;
  /** One of those tickets is In Progress. */
  busy: boolean;
  /** The welinc-auth user's email, lowercased; null for a row with no login. */
  email?: string | null;
  /** The welinc-auth user id; the Users page matches people to mechanics on it (spec 0009, AC-9). */
  authUserId?: string | null;
}

export async function getGarages(): Promise<GarageOption[]> {
  const response = await api.get<GarageOption[]>('/vrms/config/garages');
  return response.data;
}

export async function getVehicles(): Promise<VehicleOption[]> {
  const response = await api.get<VehicleOption[]>('/vrms/config/vehicles');
  return response.data;
}

export async function getAvailableMechanics(): Promise<MechanicOption[]> {
  const response = await api.get<MechanicOption[]>('/vrms/mechanics/available');
  return response.data;
}

export interface DriverOption {
  id: string;
  name: string;
  /** Only sent to a caller who can create tickets (spec 0016, AC-13). */
  licenseNumber?: string;
}

/** Active drivers matching `q` on name or license, up to 20 (spec 0016, AC-13). */
export async function getDrivers(q?: string): Promise<DriverOption[]> {
  const response = await api.get<DriverOption[]>('/vrms/config/drivers', { params: q ? { q } : undefined });
  return response.data;
}

export interface LookupOption {
  id: string;
  name: string;
}

/** The active values of a generic lookup list, such as `corporation` (spec 0016, AC-19). */
export async function getLookup(list: 'corporation' | 'vehicle_type' | 'outsource_reason'): Promise<LookupOption[]> {
  const response = await api.get<LookupOption[]>(`/vrms/lookups/${list}`);
  return response.data;
}

export interface OpenWork {
  total: number;
  /** Every open status as a key, zeros included. */
  byStatus: Record<string, number>;
}

export interface MechanicWorkload extends OpenWork {
  /** Spec 0046, AC-16: open tickets at garages the viewer can't read; absent or 0 when none. */
  elsewhere?: number;
  authUserId: string;
  /** Spec 0040: the home garage; absent from an older backend. */
  garage?: GarageOption | null;
  /** At least one open ticket is In Progress (feature 57, the same rule as the picker's `busy`). */
  occupied: boolean;
  /** Holds ticket.assignable now (suite spec 0018 child 0002, AC-33); false keeps them off pickers. */
  assignable: boolean;
}

/** Every mechanic's open work, for the Users page (team.manage, feature 57). */
export async function getMechanicWorkload(): Promise<MechanicWorkload[]> {
  const response = await api.get<MechanicWorkload[]>('/vrms/mechanics/workload', { quiet: true });
  return response.data;
}


/** One person on the Chief dashboard's Team section (spec 0022, AC-2). */
export interface MechanicRosterRow extends MechanicWorkload {
  /** The mechanics.id that ticket assignments use: the Team join key, never the name. */
  mechanicId: string;
  name: string;
  email: string | null;
  /** Their VRMS role code (built in or custom); null until the roster first fills it. */
  role: string | null;
  /** Holds ticket.verify: the lead mark (suite spec 0018 child 0002, AC-34). */
  isLead: boolean;
  /** Holds ticket.assignable: offered in assign pickers (child 0002, AC-33). */
  assignable: boolean;
  isActive: boolean;
}

/** Every active roster person, plus inactive ones still holding open tickets (mechanics.view or team.manage). */
export async function getMechanicRoster(options: { quiet?: boolean; garageId?: string } = {}): Promise<MechanicRosterRow[]> {
  const response = await api.get<MechanicRosterRow[]>('/vrms/mechanics/roster', { params: { garageId: options.garageId }, quiet: options.quiet });
  return response.data;
}

/** Why the directory feed released a ticket: the person was deleted, deactivated, or lost their VRMS role. */
export type LeaveReason = 'DELETED' | 'DEACTIVATED' | 'ROLE_REMOVED';

/** One ticket the directory feed released in the last 7 days, newest first (suite spec 0013, AC-32). */
export interface ReleasedTicket {
  /** The audit row id; a ticket released from two people appears twice. */
  id: string;
  ticketId: string;
  repairNumber: string;
  /** The ticket's status now. */
  repairStatus: RepairStatus;
  plateNumber: string;
  /** The name the release recorded; "Deleted user" after an erasure. */
  person: string | null;
  reason: LeaveReason | null;
  releasedAt: string;
}

/** Tickets released because their mechanic left VRMS (mechanics.view or team.manage). */
export async function getReleasedTickets(): Promise<ReleasedTicket[]> {
  const response = await api.get<ReleasedTicket[]>('/vrms/mechanics/released', { quiet: true });
  return response.data;
}

export interface MechanicOpenTicket {
  id: string;
  repairNumber: string;
  repairStatus: RepairStatus;
  /** Sent back as lastUpdatedAt on unassign or reassign. */
  updatedAt: string;
  plateNumber: string;
  /** Spec 0040: the ticket's garage; absent from an older backend. */
  garageName?: string;
  mechanics: { id: string; name: string }[];
}

export interface MechanicOpenTickets {
  /** Spec 0046, AC-16: the person's open tickets the viewer can't read, as a count. */
  elsewhere?: number;
  /** The person's Mechanic row id; null when they have none. */
  mechanicId: string | null;
  tickets: MechanicOpenTicket[];
}

/** The person's open tickets with every mechanic on each (team.manage, feature 57). */
/** Spec 0040, AC-4: set or clear a mechanic's home garage (team.manage). */
export async function setMechanicGarage(authUserId: string, garageId: string | null): Promise<void> {
  await api.put(`/vrms/mechanics/${authUserId}/garage`, { garageId }, { quiet: true });
}

/** Spec 0046, AC-7: replaces the garages a limited person handles; may be empty. */
export async function setPersonGarages(authUserId: string, garageIds: string[]): Promise<GarageOption[]> {
  const response = await api.put<{ garages: GarageOption[] }>(
    `/vrms/people/${authUserId}/garages`,
    { garageIds },
    { quiet: true },
  );
  return response.data.garages;
}

export async function getMechanicOpenTickets(authUserId: string): Promise<MechanicOpenTickets> {
  const response = await api.get<MechanicOpenTickets>(`/vrms/mechanics/${authUserId}/open-tickets`, { quiet: true });
  return response.data;
}

export interface VehicleSummary {
  id: string;
  plateNumber: string;
  model: string;
  status: string;
  type: { id: string; name: string } | null;
  lastOdometer: number;
  /** Spec 0029 (child 0005), AC-31: VMMS's reading; the form starts there and can't go lower. */
  vmmsOdometer?: number;
  /** AC-28: VMMS is deciding whether to retire the truck, so it takes no new ticket. */
  retirementPending?: boolean;
  lastRepairAt: string | null;
  lastDriver: { id: string; name: string; licenseNumber: string } | null;
  openTicket: { id: string; repairNumber: string; repairStatus: string } | null;
  /** Spec 0036, AC-14: categories that already meet the recurring issue rule, most repairs first. */
  recurringIssues?: RecurringIssue[];
  /** Spec 0036, AC-14: the window the count used, from the repairs.repeatWindowDays setting. */
  repeatWindowDays?: number;
}

export interface RecurringIssue {
  categoryId: string;
  categoryName: string;
  count: number;
  lastRepairNumber: string;
  lastClosedAt: string;
}

/** What the system knows about a truck, for the new ticket form (ticket.create, spec 0016, AC-11). */
export async function getVehicleSummary(id: string): Promise<VehicleSummary> {
  const response = await api.get<VehicleSummary>(`/vrms/vehicles/${id}/summary`, { quiet: true });
  return response.data;
}

export interface LookupValue {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

/** Every value of a list, inactive ones too (lookups.manage, spec 0016, AC-19). */
export async function getLookupAll(list: string): Promise<LookupValue[]> {
  const response = await api.get<LookupValue[]>(`/vrms/lookups/${list}/all`, { quiet: true });
  return response.data;
}

export async function createLookupValue(list: string, name: string): Promise<LookupValue> {
  const response = await api.post<LookupValue>(`/vrms/lookups/${list}`, { name }, { quiet: true });
  return response.data;
}

export async function updateLookupValue(
  list: string,
  id: string,
  change: { name?: string; isActive?: boolean },
): Promise<LookupValue> {
  const response = await api.patch<LookupValue>(`/vrms/lookups/${list}/${id}`, change, { quiet: true });
  return response.data;
}

/** Spec 0029, AC-36: one of VMMS's active outside shops. */
export interface OutsideShop {
  id: string;
  name: string;
}

/** VMMS's list, or the last one read in 24 hours (`stale`) while VMMS can't be reached; 503 with none. */
export async function getOutsideShops(): Promise<{ shops: OutsideShop[]; stale: boolean }> {
  const response = await api.get<{ shops: OutsideShop[]; stale: boolean }>('/vrms/config/outside-shops', { quiet: true });
  return response.data;
}
