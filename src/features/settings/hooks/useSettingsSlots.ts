import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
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

/** In its place on the Settings page, or right here when the section stands alone. */
export function inSlot(slot: HTMLElement | null, content: ReactNode): ReactNode {
  return slot ? createPortal(content, slot) : content;
}
