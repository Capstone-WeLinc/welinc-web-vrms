import { z } from 'zod';
import type { PriorityLevel } from '../../../types';
import type { UpcomingTrip } from '../../../lib/api/expediteApi';
import { formatCalendarDay } from '../../../lib/utils/format';
import { inputTime, localToIso } from './dueDateEdit';
import { toManilaInput } from './timeCorrections';

// Spec 0029 (child 0003): the pure rules behind the Upcoming trips card and the expedite banner.

const ORDER: PriorityLevel[] = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/** AC-19: the Accept dialog starts one step above the ticket's priority, never above Critical. */
export function stepUpPriority(priority: PriorityLevel): PriorityLevel {
  const at = ORDER.indexOf(priority);
  return ORDER[Math.min(at + 1, ORDER.length - 1)];
}

/** `Nov 29` plus ` 06:30` when BMS has a dispatch time. BMS sends calendar values, so nothing shifts zone. */
export function tripWhen(trip: Pick<UpcomingTrip, 'serviceDate' | 'dispatchTime'>): string {
  const day = formatCalendarDay(trip.serviceDate);
  if (!trip.dispatchTime) return day;
  const [h, min] = trip.dispatchTime.split(':');
  return `${day} ${h.padStart(2, '0')}:${min.padStart(2, '0')}`;
}

/** BMS's dispatch status in words; anything new shows as BMS wrote it. */
export function tripStatusLabel(status: string): string {
  if (status === 'CONFIRMED') return 'Confirmed';
  if (status === 'PENDING') return 'Pending';
  return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
}

/** `Dec 1`, the day BMS needs the truck by, or null when BMS gave no date. */
export function neededByDay(neededBy: string | null): string | null {
  return neededBy ? formatCalendarDay(neededBy) : null;
}

export const acceptExpediteSchema = z.object({
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  /** Empty keeps the ticket's date. */
  dueAt: z
    .string()
    .refine((v) => v === '' || !Number.isNaN(inputTime(v)), 'Enter a valid date and time.'),
});
export type AcceptExpediteValues = z.infer<typeof acceptExpediteSchema>;

/**
 * The accept body: the picked priority, and the date only when it differs from the ticket's,
 * so an untouched date field never rewrites the due date.
 */
export function acceptBody(
  values: AcceptExpediteValues,
  ticket: { dueAt?: string | null; updatedAt: string },
): { priority: PriorityLevel; dueAt?: string; updatedAt: string } {
  const body: { priority: PriorityLevel; dueAt?: string; updatedAt: string } = {
    priority: values.priority,
    updatedAt: ticket.updatedAt,
  };
  if (values.dueAt && values.dueAt !== toManilaInput(ticket.dueAt)) {
    body.dueAt = localToIso(values.dueAt);
  }
  return body;
}

/** The banner's title: who asks, and for how many Job Orders. */
export function expediteTitle(count: number): string {
  return count === 1 ? 'BMS asks to speed up this repair' : `BMS asks to speed up this repair for ${count} Job Orders`;
}
