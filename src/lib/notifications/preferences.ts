import type { NotificationPreference, NotificationPreferences, PreferenceChange } from '../api/notificationsApi';

// Spec 0031, AC-18 and AC-19: the bell's settings view as pure functions, so Vitest can run them.

export const PREFERENCE_GROUPS: NotificationPreference['group'][] = ['Your work', 'Requests', 'Verification', 'Deadlines', 'Other systems', 'Reports'];

/** The types by settings group, in the catalog's order, skipping empty groups. */
export function groupPreferences(types: NotificationPreference[]) {
  return PREFERENCE_GROUPS.map((group) => ({ group, types: types.filter((t) => t.group === group) })).filter(
    (g) => g.types.length > 0,
  );
}

/** The line under a Bell switch that can't (fully) be turned off (AC-18). */
export function bellNote(pref: Pick<NotificationPreference, 'bellLocked'>): string | null {
  if (pref.bellLocked === 'all') return 'Always on for your own work';
  if (pref.bellLocked === 'assigned') return 'Your own tickets always reach the bell';
  return null;
}

/** True when the Bell switch is disabled: only a full lock (overdue can still be switched). */
export function bellDisabled(pref: Pick<NotificationPreference, 'bellLocked'>): boolean {
  return pref.bellLocked === 'all';
}

/** What the view shows right after a switch moves, before the server answers. */
export function applyChange(view: NotificationPreferences, change: PreferenceChange): NotificationPreferences {
  return {
    ...view,
    types: view.types.map((t) =>
      t.type !== change.type
        ? t
        : {
            ...t,
            bell: typeof change.bell === 'boolean' ? change.bell : t.bell,
            email: typeof change.email === 'boolean' ? change.email : t.email,
            push: typeof change.push === 'boolean' ? { ...t.push, value: change.push } : t.push,
            customized: true,
          },
    ),
  };
}

/** "Reset to defaults": null for every type in the view clears its stored choice (AC-19). */
export function resetChanges(types: NotificationPreference[]): PreferenceChange[] {
  return types.map((t) => ({ type: t.type, bell: null, email: null, push: null }));
}

/** The defaults the view shows right after Reset, before the server answers. */
export function applyReset(view: NotificationPreferences): NotificationPreferences {
  return {
    ...view,
    types: view.types.map((t) => ({
      ...t,
      bell: true,
      email: t.emailDefault,
      push: { ...t.push, value: t.push.default },
      customized: false,
    })),
  };
}

/**
 * VRMS spec 0035, AC-23a: the Push column shows once the person has a phone that takes pushes,
 * and only while the server sends push (AC-23), like the phone hides its own Push switches.
 */
export function showPushColumn(view: Pick<NotificationPreferences, 'pushAvailable' | 'hasPushDevice'>): boolean {
  return view.pushAvailable && view.hasPushDevice;
}
