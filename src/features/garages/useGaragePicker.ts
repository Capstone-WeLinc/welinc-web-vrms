import { useCallback, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePermissions, useCan } from '@/lib/permissions/usePermissions';
import { useAuthStore } from '@/store/authStore';
import { storedPickFor, useGaragePickStore } from './garagePickerStore';
import { defaultLabel, pickerMode, resolvePick, takeLegacyGarage, type PickerGarage } from './pickerLogic';

export interface GaragePicker {
  /** Only people with `ticket.view_all` and at least one garage get a picker. */
  canPick: boolean;
  mode: 'none' | 'single' | 'menu';
  garages: PickerGarage[];
  /** The picked garage's id, or undefined for the default; this is what lists send as `garageId`. */
  garageId: string | undefined;
  /** The picked garage's name, or the default label when none. */
  label: string;
  defaultLabel: string;
  /** True when exactly one garage is in play: rows don't repeat the garage (AC-14). */
  single: boolean;
  /** AC-6: a limited person with no garage yet; lists show only their assigned tickets. */
  noGarage: boolean;
  setGarage: (garageId: string | null) => void;
}

/** Spec 0046, AC-11 to AC-14: one hook for the top bar and every list that follows the pick. */
export function useGaragePicker(): GaragePicker {
  const userId = useAuthStore((state) => state.user?.id) ?? '';
  const { garages: mine } = usePermissions();
  const viewAll = useCan('ticket.view_all');
  const picks = useGaragePickStore((state) => state.picks);
  const setPick = useGaragePickStore((state) => state.setPick);

  const mode = viewAll ? pickerMode(mine) : 'none';
  const items = mode === 'none' ? [] : (mine?.items ?? []);
  const picked = mode === 'none' ? null : resolvePick(storedPickFor(picks, userId), items);
  const fallback = mine ? defaultLabel(mine) : 'All garages';

  const setGarage = useCallback((id: string | null) => setPick(userId, id), [setPick, userId]);

  return {
    canPick: mode !== 'none',
    mode,
    garages: items,
    garageId: picked ?? undefined,
    label: mode === 'single' ? items[0].name : (items.find((g) => g.id === picked)?.name ?? fallback),
    defaultLabel: fallback,
    single: mode === 'single' || picked !== null,
    noGarage: viewAll && !!mine && !mine.all && mine.items.length === 0,
    setGarage,
  };
}

/** Reads an old `/repairs?garage=` link once into the picker, then drops it from the address. */
export function useLegacyGarageLink(): void {
  const { search, pathname } = useLocation();
  const navigate = useNavigate();
  const { mode, garages, setGarage } = useGaragePicker();
  useEffect(() => {
    if (!search.includes('garage=')) return;
    if (mode === 'none') return;
    const taken = takeLegacyGarage(search, garages);
    if (!taken) return;
    if (taken.garageId && mode === 'menu') setGarage(taken.garageId);
    navigate({ pathname, search: taken.search }, { replace: true });
  }, [search, pathname, mode, garages, setGarage, navigate]);
}
