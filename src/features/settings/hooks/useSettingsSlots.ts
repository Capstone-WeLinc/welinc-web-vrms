import { useOutletContext } from 'react-router-dom';

/** Places on the Settings page a section can fill: beside its heading, and along the page's bottom edge. */
export interface SettingsSlots {
  search: HTMLElement | null;
  bar: HTMLElement | null;
}

const NONE: SettingsSlots = { search: null, bar: null };

export function useSettingsSlots(): SettingsSlots {
  return useOutletContext<SettingsSlots | undefined>() ?? NONE;
}
