/**
 * Spec 0046, AC-11: the top bar's garage picker. Pure rules: which garage a stored pick resolves
 * to, and how the picker reads. The server only narrows by `garageId`, so a pick the person no
 * longer has falls back to the default and the app never sends it.
 */
export interface PickerGarage {
  id: string;
  name: string;
}

export interface MyGarages {
  all: boolean;
  items: PickerGarage[];
}

export type PickerMode = 'none' | 'single' | 'menu';

const KEY_PREFIX = 'vrms.garagePick.';

/** Null (the default) when the stored id isn't one of the person's garages. */
export function resolvePick(stored: string | null | undefined, garages: PickerGarage[]): string | null {
  if (!stored) return null;
  return garages.some((garage) => garage.id === stored) ? stored : null;
}

export function pickerMode(garages: MyGarages | undefined): PickerMode {
  if (!garages) return 'none';
  if (garages.all) return garages.items.length > 0 ? 'menu' : 'none';
  if (garages.items.length === 0) return 'none';
  return garages.items.length === 1 ? 'single' : 'menu';
}

export function defaultLabel(garages: MyGarages): string {
  return garages.all ? 'All garages' : 'All my garages';
}

export function storageKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

export function readStoredPick(userId: string): string | null {
  try {
    return window.localStorage.getItem(storageKey(userId));
  } catch {
    return null;
  }
}

export function writeStoredPick(userId: string, garageId: string | null): void {
  try {
    if (garageId) window.localStorage.setItem(storageKey(userId), garageId);
    else window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Private window or blocked storage: the pick lasts until reload
  }
}

/** An old `/repairs?garage=` link: the id to adopt (when it is one of the person's garages) and the search without it. */
export function takeLegacyGarage(
  search: string,
  garages: PickerGarage[],
): { garageId: string | null; search: string } | null {
  const params = new URLSearchParams(search);
  if (!params.has('garage')) return null;
  const value = params.get('garage');
  params.delete('garage');
  const rest = params.toString();
  return { garageId: resolvePick(value, garages), search: rest ? `?${rest}` : '' };
}

/** Spec 0046, AC-22: the garage ids in a saved report's filter that the person doesn't have. Empty for Admin. */
export function foreignGarageIds(filterValue: string | undefined, mine: MyGarages | undefined): string[] {
  if (!filterValue || !mine || mine.all) return [];
  const own = new Set(mine.items.map((garage) => garage.id));
  return filterValue
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id && !own.has(id));
}

export function foreignReportMessage(names: string[]): string {
  return `This report is for ${names.join(' and ')}, which isn't one of your garages.`;
}

/** The address of a ready made report, with the picked garage filled in when the report filters by garage. */
export function readyReportPath(key: string, supportsGarage: boolean, garageId: string | undefined): string {
  return supportsGarage && garageId ? `/reports/${key}?garageId=${encodeURIComponent(garageId)}` : `/reports/${key}`;
}

/**
 * QA rule: the top bar picks where you work; a page's own filter picks what you look at. These
 * pages carry their own garage filter, so the top bar shows no picker there.
 */
const OWN_GARAGE_FILTER = ['/audit-logs', '/analytics', '/reports'];

export function hidesGaragePicker(pathname: string): boolean {
  return OWN_GARAGE_FILTER.some((root) => pathname === root || pathname.startsWith(`${root}/`));
}

/** Read only top bar text for someone who can't pick: their garage, or how many. Null with none. */
export function readOnlyGarageLabel(garages: MyGarages | undefined): string | null {
  if (!garages || garages.all || garages.items.length === 0) return null;
  if (garages.items.length === 1) return garages.items[0].name;
  return garages.items.map((garage) => garage.name).join(', ');
}

/** A page filter's garage: kept only when it is one of the person's, else the default (undefined). */
export function filterGarage(value: string | null | undefined, garages: PickerGarage[]): string | undefined {
  return resolvePick(value, garages) ?? undefined;
}
