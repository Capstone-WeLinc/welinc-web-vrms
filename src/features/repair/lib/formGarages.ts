import type { GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { MyGarages } from '../../garages/pickerLogic';

// Spec 0046, AC-19: a limited person creates tickets only in their own garages.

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
