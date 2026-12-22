import type {
  LastDriverAnswer,
  NewTicketAssignee,
  NewTicketOptions,
  NewTicketTruck,
  NewTicketTruckTrip,
  NewTicketVehicleSummary,
} from '../../features/repair/new-ticket/types';
import { api } from './client';

// Spec 0048: the read routes behind the three step New ticket form. Each is quiet: the form shows
// its own state and Retry where the answer belongs.

export async function getNewTicketOptions(): Promise<NewTicketOptions> {
  return (await api.get<NewTicketOptions>('/vrms/repairs/new/options', { quiet: true })).data;
}

export async function getNewTicketTrucks(): Promise<NewTicketTruck[]> {
  return (await api.get<NewTicketTruck[]>('/vrms/repairs/new/trucks', { quiet: true })).data;
}

export async function getNewTicketTrips(garageId: string): Promise<NewTicketTruckTrip[]> {
  return (await api.get<NewTicketTruckTrip[]>('/vrms/repairs/new/trips', { params: { garageId }, quiet: true })).data;
}

export async function getNewTicketAssignees(
  garageId: string,
  vehicleId: string,
  categoryIds: string[],
  search?: string,
): Promise<NewTicketAssignee[]> {
  const response = await api.get<NewTicketAssignee[]>('/vrms/repairs/new/assignees', {
    params: {
      garageId,
      ...(vehicleId ? { vehicleId } : {}),
      ...(categoryIds.length > 0 ? { categoryIds: categoryIds.join(',') } : {}),
      ...(search ? { search } : {}),
    },
    quiet: true,
  });
  return response.data;
}

/** The vehicle summary with the fields spec 0048 added. */
export async function getNewTicketSummary(vehicleId: string): Promise<NewTicketVehicleSummary> {
  return (await api.get<NewTicketVehicleSummary>(`/vrms/vehicles/${vehicleId}/summary`, { quiet: true })).data;
}

/** Spec 0052, AC-37: the truck's newest known driver; one read per picked truck. */
export async function getLastDriver(vehicleId: string, referralId?: string): Promise<LastDriverAnswer> {
  return (
    await api.get<LastDriverAnswer>('/vrms/new-ticket/last-driver', {
      params: { vehicleId, ...(referralId ? { referralId } : {}) },
      quiet: true,
    })
  ).data;
}
