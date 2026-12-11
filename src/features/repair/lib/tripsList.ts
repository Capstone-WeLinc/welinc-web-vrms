import type { UpcomingTrip } from '../../../lib/api/expediteApi';

// Spec 0029 (child 0003), AC-16: how many trips the card shows before it summarizes the rest.
export const TRIPS_SHOWN = 5;

export const BMS_UNREACHABLE = 'BMS can’t be reached.';
export const NO_TRIPS = 'No trips booked in the next 14 days.';

/** The rows shown, and how many more there are. */
export function visibleTrips(items: UpcomingTrip[], limit = TRIPS_SHOWN) {
  return { shown: items.slice(0, limit), more: Math.max(0, items.length - limit) };
}

/** The soonest trip, or null with no trips or when BMS can't be reached. */
export function nextTrip(trips: { available: boolean; items?: UpcomingTrip[] } | null): UpcomingTrip | null {
  return trips?.available ? (trips.items?.[0] ?? null) : null;
}

/** A trip that leaves before the ticket's due time: BMS sends Manila calendar values, so the date is read at +08:00. */
export function leavesBeforeDue(trip: Pick<UpcomingTrip, 'serviceDate' | 'dispatchTime'>, dueAt: string | null | undefined): boolean {
  if (!dueAt) return false;
  // BMS may send "6:30": pad it, or the moment would be Invalid Date
  const [h = '0', min = '0'] = (trip.dispatchTime ?? '00:00').split(':');
  const leaves = new Date(`${trip.serviceDate}T${h.padStart(2, '0')}:${min.padStart(2, '0')}:00+08:00`).getTime();
  return Number.isFinite(leaves) && leaves < new Date(dueAt).getTime();
}
