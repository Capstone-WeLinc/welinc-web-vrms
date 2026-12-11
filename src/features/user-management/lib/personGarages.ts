import type { GarageOption, MechanicWorkload } from '../../../lib/api/vrmsConfigApi';
import type { TeamMember } from '../../../types';
import { getAccountStatus } from './accountStatus';

// Spec 0050, Garage rule (AC-3): one rule for the Garage column, the Garage filter, the no garage
// chip and the dialog's summary line.
//   limited                      → the garages they can see (none is No garage)
//   not limited, on the roster   → their home garage, Works at (null is No garage)
//   otherwise                    → every garage
// Roster membership and home garages come from the workload, so until it lands a person who is
// not limited reads as unknown (AC-11: a dash).

export const NO_GARAGE = 'none';

export type GarageView =
  | { kind: 'unknown' }
  | { kind: 'all' }
  /** Sorted by name; empty means No garage. */
  | { kind: 'list'; garages: GarageOption[] };

type Workload = ReadonlyMap<string, MechanicWorkload> | null;

const byName = (a: GarageOption, b: GarageOption) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

export function personGarages(user: Pick<TeamMember, 'id' | 'limited' | 'garages'>, workload: Workload): GarageView {
  if (user.limited === true) return { kind: 'list', garages: [...(user.garages ?? [])].sort(byName) };
  if (!workload) return { kind: 'unknown' };
  const row = workload.get(user.id);
  if (!row) return { kind: 'all' };
  return { kind: 'list', garages: row.garage ? [row.garage] : [] };
}

export function isNoGarage(view: GarageView) {
  return view.kind === 'list' && view.garages.length === 0;
}

/** The Garage column's text: "Marikina, Sta. Rosa", "All garages", "No garage", or null for a dash. */
export function garageText(view: GarageView): string | null {
  if (view.kind === 'unknown') return null;
  if (view.kind === 'all') return 'All garages';
  if (view.garages.length === 0) return 'No garage';
  return view.garages.map((g) => g.name).join(', ');
}

/** The summary line's garages: names joined with commas, or "no garage" when empty. */
export function garageNames(view: GarageView): string {
  if (view.kind !== 'list') return '';
  return view.garages.length ? view.garages.map((g) => g.name).join(', ') : 'no garage';
}

/**
 * Whether the person matches the Garage filter: OR inside the filter. "Every garage" holds each
 * named garage but never No garage; an unknown set matches nothing until the workload lands.
 */
export function matchesGarages(view: GarageView, picked: readonly string[]) {
  if (picked.length === 0) return true;
  if (view.kind === 'unknown') return false;
  if (view.kind === 'all') return picked.some((id) => id !== NO_GARAGE);
  if (view.garages.length === 0) return picked.includes(NO_GARAGE);
  return view.garages.some((g) => picked.includes(g.id));
}

/**
 * AC-4: active, and limited with no garages or on the roster with no home garage. Wider than
 * spec 0046's count, which held only limited people.
 */
export function hasNoGarage(user: TeamMember, workload: Workload) {
  return getAccountStatus(user) === 'ACTIVE' && isNoGarage(personGarages(user, workload));
}

export function noGarageCount(users: readonly TeamMember[], workload: Workload) {
  return users.filter((user) => hasNoGarage(user, workload)).length;
}

export function noGarageChipText(count: number) {
  return `${count} ${count === 1 ? 'person has' : 'people have'} no garage`;
}
