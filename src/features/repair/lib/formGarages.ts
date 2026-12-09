import type { GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { MyGarages } from '../../garages/pickerLogic';

// Spec 0046, AC-19: a limited person creates tickets only in their own garages, and picking a
// truck fills in its home garage unless the user already chose a garage by hand.

/** The garages a caller may pick on the New ticket form. `null` while the list has not loaded. */
export function allowedFormGarages(
  allGarages: readonly GarageOption[] | null,
  mine: MyGarages | undefined,
  seesAll: boolean,
): GarageOption[] | null {
  if (allGarages === null) return null;
  if (!seesAll || !mine || mine.all) return [...allGarages];
  const ownIds = new Set(mine.items.map((g) => g.id));
  return allGarages.filter((g) => ownIds.has(g.id));
}

/**
 * The garage name to prefill when a truck is picked, or null to leave the field alone:
 * skipped once the user chose a garage by hand, when the truck has no home garage, or when that
 * garage is outside the caller's allowed choices.
 */
export function prefillVehicleGarage({
  vehicleGarage,
  allowedGarages,
  pickedByHand,
}: {
  vehicleGarage: GarageOption | null | undefined;
  allowedGarages: readonly GarageOption[] | null;
  pickedByHand: boolean;
}): string | null {
  if (pickedByHand || !vehicleGarage) return null;
  if (allowedGarages && !allowedGarages.some((g) => g.id === vehicleGarage.id || g.name === vehicleGarage.name)) {
    return null;
  }
  return vehicleGarage.name;
}
