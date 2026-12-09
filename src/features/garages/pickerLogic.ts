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
