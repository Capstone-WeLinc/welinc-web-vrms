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
export async function getLookup(list: 'corporation' | 'vehicle_type' | 'outsource_reason' | 'hold_reason'): Promise<LookupOption[]> {
  const response = await api.get<LookupOption[]>(`/vrms/lookups/${list}`);
  return response.data;
}

/** The active Parts list (spec 0051, AC-13); quiet, since a part name can always be typed. */
export async function getPartsList(): Promise<LookupOption[]> {
  const response = await api.get<LookupOption[]>('/vrms/lookups/part', { quiet: true });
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
  /** Spec 0050, AC-25: open tickets the viewer can read that are late (isLate); absent on an older backend. */
  overdue?: number;
  /** Spec 0050, AC-25: holds ticket.verify (a Chief), from the roster sync; absent on an older backend. */
  isLead?: boolean;
}

/** Every mechanic's open work, for the Users page (team.manage, feature 57). */
export async function getMechanicWorkload(): Promise<MechanicWorkload[]> {
  const response = await api.get<MechanicWorkload[]>('/vrms/mechanics/workload', { quiet: true });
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
  /** Spec 0050, AC-26: the first issue's description; null when the ticket has no issue yet. */
  work?: string | null;
  /** Spec 0050, AC-26: how many issues the ticket has. */
  issueCount?: number;
  /** Spec 0050, AC-26: make and model ("Isuzu Elf NKR"); null when unknown. */
  vehicleModel?: string | null;
  /** Spec 0050, AC-26: null when the ticket has no due date. */
  dueAt?: string | null;
  /** Spec 0050, AC-26: late by isLate. */
  overdue?: boolean;
  /** Spec 0050, AC-26: the ticket's garage id, so the Reassign picker lists that garage first. */
  garageId?: string;
}

/** Spec 0050, AC-26: the person's current job, from the tickets the viewer can read. */
export interface MechanicCurrentJob {
  ticketId: string;
  repairNumber: string;
  plateNumber: string;
  since: string;
}

export interface MechanicOpenTickets {
  /** Spec 0046, AC-16: the person's open tickets the viewer can't read, as a count. */
  elsewhere?: number;
  /** The person's Mechanic row id; null when they have none. */
  mechanicId: string | null;
  tickets: MechanicOpenTicket[];
  /** Spec 0050, AC-26: null when no readable In progress ticket; absent on an older backend. */
  current?: MechanicCurrentJob | null;
  /** Spec 0050, AC-26: their last own move to For verification; null when none. */
  lastJobDoneAt?: string | null;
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
