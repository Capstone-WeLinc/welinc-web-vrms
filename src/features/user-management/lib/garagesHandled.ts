import type { TeamMember } from '../../../types';
import { getAccountStatus } from './accountStatus';

// Spec 0046, AC-7 and AC-8: the garages a limited person handles, as the Users page shows them.

type GarageFields = Pick<TeamMember, 'limited' | 'garages'>;

/** Only a limited person is held to garages; everyone else sees all of them, so nothing shows. */
export function isLimited(user: GarageFields) {
  return user.limited === true;
}

/** A limited person with no garage sees only the tickets assigned to them (AC-6). */
export function hasNoGarage(user: GarageFields) {
  return isLimited(user) && (user.garages ?? []).length === 0;
}

/** Active people only: an inactive or deleted account is not waiting on anyone. */
export function noGarageCount(users: readonly TeamMember[]) {
  return users.filter((user) => getAccountStatus(user) === 'ACTIVE' && hasNoGarage(user)).length;
}

export function sameIds(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id) => b.includes(id));
}
