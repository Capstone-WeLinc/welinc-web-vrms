import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';
import { byGarage, mechanicEmail, type GarageRef } from './mechanicOrder';

export const ALL_MECHANICS = 'all';

export interface MechanicFilterOption {
  value: string;
  label: string;
  subtitle?: string;
  keywords?: string[];
  group?: string;
}

/**
 * The repair list's Mechanic filter (Samuel, Dec 2026: type to find a mechanic). "All" first, then
 * the picked garage's mechanics under "<garage> garage" and the rest under "Other garages", each
 * alphabetical (spec 0040: sort first, never filter out). With no garage picked: one plain list.
 * The email sits under the name and the search matches it, like every mechanic picker.
 */
export function mechanicFilterOptions(mechanics: readonly MechanicOption[], garage: GarageRef): MechanicFilterOption[] {
  return [
    { value: ALL_MECHANICS, label: 'All' },
    ...byGarage(mechanics, garage).map(({ mechanic, group }) => ({
      value: mechanic.id,
      label: mechanic.name,
      group,
      ...mechanicEmail(mechanic),
    })),
  ];
}

/** The phone sheet's search: name or email, spacing and case ignored. "All" always stays. */
export function matchMechanicOptions(options: readonly MechanicFilterOption[], query: string): MechanicFilterOption[] {
  const q = query.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!q) return [...options];
  return options.filter(
    (o) => o.value === ALL_MECHANICS || o.label.toLowerCase().includes(q) || (o.keywords ?? []).some((k) => k.toLowerCase().includes(q)),
  );
}
