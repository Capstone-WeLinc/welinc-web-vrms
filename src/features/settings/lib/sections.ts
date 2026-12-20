import { Bell, History, ListTree, Power, SlidersHorizontal, Store, Truck, type LucideIcon } from 'lucide-react';
import type { PermissionKey } from '../../../lib/permissions/keys';

export interface SettingsSection {
  path: string;
  label: string;
  description: string;
  icon: LucideIcon;
  /** The key that shows the section (spec 0012, AC-21). */
  permission: PermissionKey;
}

// Spec 0012, AC-21, in order. Roles and permissions left with suite spec 0013 (AC-30): the matrix
// is edited in the portal, and SettingsSectionNav links there instead.
export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    path: 'modules',
    label: 'Modules',
    description: 'Turn AI, Analytics and the Knowledge base on or off.',
    icon: Power,
    permission: 'settings.manage',
  },
  {
    path: 'thresholds',
    label: 'Thresholds',
    description: 'The numbers behind due dates, repeat repairs, uploads and suggestions.',
    icon: SlidersHorizontal,
    permission: 'settings.manage',
  },
  {
    // VRMS spec 0031, AC-20
    path: 'notifications',
    label: 'Notifications',
    description: 'Which emails people start with, how long email waits, and how long the bell keeps items.',
    icon: Bell,
    permission: 'settings.manage',
  },
  {
    path: 'lookups',
    label: 'Lookup lists',
    description: 'The choices people pick from in VRMS. Deactivate one to take it out of the lists.',
    icon: ListTree,
    permission: 'lookups.manage',
  },
  {
    path: 'vehicles',
    label: 'Vehicles',
    description: 'The trucks and their history. VMMMS Operations adds and changes them.',
    icon: Truck,
    permission: 'vehicle.manage',
  },
  {
    // Spec 0038, 0001 AC-9: VMMS's shops with VRMS's numbers (the section also needs ticket.view_all)
    path: 'outside-shops',
    label: 'Outside shops',
    description: 'How each outside shop does on your jobs: speed, spend and corrections.',
    icon: Store,
    permission: 'ticket.outsource',
  },
  {
    path: 'history',
    label: 'Change history',
    description: 'Who changed which setting or list, and why.',
    icon: History,
    permission: 'settings.manage',
  },
];

/** The keys that show the Settings nav item: any one section's key. */
export const SETTINGS_KEYS: PermissionKey[] = [...new Set(SETTINGS_SECTIONS.map((s) => s.permission))];

export function allowedSections(can: (key: PermissionKey) => boolean): SettingsSection[] {
  return SETTINGS_SECTIONS.filter((section) => can(section.permission));
}

// Spec 0012, AC-27
export const STALE_SETTINGS_TOAST = 'Someone else saved settings. The latest values are loaded, please make your change again.';
