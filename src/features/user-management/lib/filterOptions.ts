import type { GarageOption } from '../../../lib/api/vrmsConfigApi';
import type { CatalogRole, TeamMember } from '../../../types';
import { vrmsRoles } from './accountStatus';
import { NO_GARAGE } from './personGarages';
import { WORK_FILTERS, WORK_LABELS } from './workload';

// Spec 0050, AC-2: the options behind the Role, Garage and Work filters, and the chip text.

export type FilterOption = {
  value: string;
  label: string;
  count?: number;
  /** Shown in the warning text color (No garage). */
  warn?: boolean;
};

/**
 * The catalog's VRMS roles with how many people in the current tab hold each. A picked role the
 * catalog doesn't list still shows, by its code, so it can be cleared.
 */
export function roleOptions(catalog: readonly Pick<CatalogRole, 'code' | 'name'>[], tabUsers: readonly TeamMember[], picked: readonly string[]): FilterOption[] {
  const count = (code: string) => tabUsers.filter((user) => vrmsRoles(user).includes(code as never)).length;
  const known = catalog.map((role) => ({ value: role.code, label: role.name, count: count(role.code) }));
  const unknown = picked.filter((code) => !catalog.some((role) => role.code === code)).map((code) => ({ value: code, label: code, count: count(code) }));
  return [...known, ...unknown];
}

/** Every garage, then No garage. */
export function garageOptions(garages: readonly GarageOption[]): FilterOption[] {
  return [...garages.map((g) => ({ value: g.id, label: g.name })), { value: NO_GARAGE, label: 'No garage', warn: true }];
}

export const WORK_OPTIONS: FilterOption[] = WORK_FILTERS.map((work) => ({ value: work, label: WORK_LABELS[work] }));

/** "Sta. Rosa", or "Sta. Rosa +1" when more are picked; a value with no option shows as itself. */
export function chipValue(options: readonly FilterOption[], picked: readonly string[]) {
  if (picked.length === 0) return '';
  const first = options.find((o) => o.value === picked[0])?.label ?? picked[0];
  return picked.length > 1 ? `${first} +${picked.length - 1}` : first;
}
