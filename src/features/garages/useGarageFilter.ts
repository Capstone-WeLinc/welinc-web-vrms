import { useCan, usePermissions } from '@/lib/permissions/usePermissions';
import { defaultLabel, filterGarage, pickerMode, type PickerGarage } from './pickerLogic';

export interface GarageFilterChoices {
  /** Only people with `ticket.view_all` and two or more garages get a filter (one garage has nothing to pick). */
  show: boolean;
  garages: PickerGarage[];
  defaultLabel: string;
  /** The filter's value as the API takes it: one of the person's garages, else undefined. */
  resolve: (value: string | null | undefined) => string | undefined;
  nameOf: (id: string | undefined) => string | undefined;
}

/** The garages a page's own garage filter offers (audit log, reports). Same rules as the top bar picker. */
export function useGarageFilter(): GarageFilterChoices {
  const { garages: mine } = usePermissions();
  const viewAll = useCan('ticket.view_all');
  const mode = viewAll ? pickerMode(mine) : 'none';
  const garages = mode === 'none' ? [] : (mine?.items ?? []);
  return {
    show: mode === 'menu',
    garages,
    defaultLabel: mine ? defaultLabel(mine) : 'All garages',
    resolve: (value) => filterGarage(value, garages),
    nameOf: (id) => (id ? garages.find((garage) => garage.id === id)?.name : undefined),
  };
}
