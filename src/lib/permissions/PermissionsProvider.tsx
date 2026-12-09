import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AbilityProvider } from '@casl/react';
import { getMyPermissions, type MyPermissions } from '../api/permissionsApi';
import { getApiErrorMessage } from '../api/errors';
import { NO_PERMISSIONS, PermissionsContext, type PermissionsStatus } from './context';
import { ALL_MODULES_ON, buildAbility, FORBIDDEN_EVENT, PERMISSIONS_REFETCH_MS, PERMISSIONS_SIGNAL_MS, type Modules } from './keys';
import { isStreamLive, onNotificationEvent, onStreamLive } from '../notifications/notificationStore';
import { refresh } from '../session/session';
import { useAuthStore } from '../../store/authStore';

interface Loaded {
  status: PermissionsStatus;
  ability: typeof NO_PERMISSIONS;
  keys: readonly string[];
  modules: Modules;
  inRoster: boolean;
  garages?: MyPermissions['garages'];
  error?: string;
}

function sameKeys(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((key) => b.includes(key));
}

function sameGarages(a: MyPermissions['garages'], b: MyPermissions['garages']) {
  if (!a || !b) return a === b;
  return a.all === b.all && a.items.length === b.items.length && a.items.every((g, i) => g.id === b.items[i].id && g.name === b.items[i].name);
}

function sameModules(a: Modules, b: Modules) {
  return a.ai === b.ai && a.analytics === b.analytics && a.knowledge === b.knowledge;
}

/**
 * Spec 0011, AC-23: fetches the caller's keys after sign in, again on window focus and right after
 * any 403. Once loaded, a failed refetch keeps the last keys.
 * Spec 0012, AC-12: the modules are compared too, so a modules only change still updates.
 * Spec 0031, AC-16: the notification stream's `permissions` message refetches at once (after a
 * token refresh when the person's own roles changed); the 60 second poll runs only while the
 * stream is down, so a tab on the fallback poll still catches up.
 */
export function PermissionsProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<Loaded>({
    status: 'loading',
    ability: NO_PERMISSIONS,
    keys: [],
    modules: ALL_MODULES_ON,
    inRoster: false,
  });
  const inFlight = useRef(false);

  const load = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    getMyPermissions()
      .then(({ keys, modules, inRoster = false, garages }) => {
        setLoaded((prev) =>
          prev.status === 'ready' &&
          sameKeys(prev.keys, keys) &&
          sameModules(prev.modules, modules) &&
          prev.inRoster === inRoster &&
          sameGarages(prev.garages, garages)
            ? prev
            : { status: 'ready', ability: buildAbility(keys), keys, modules, inRoster, garages },
        );
      })
      .catch((err) => {
        // A 401 signs out in the axios instance; anything else only matters before the first load
        setLoaded((prev) =>
          prev.status === 'ready'
            ? prev
            : { ...prev, status: 'error', error: getApiErrorMessage(err, 'Could not load your permissions.') },
        );
      })
      .finally(() => {
        inFlight.current = false;
      });
  }, []);

  useEffect(() => {
    load();
    let timer: number | null = null;
    const poll = (streamUp: boolean) => {
      if (streamUp && timer !== null) {
        window.clearInterval(timer);
        timer = null;
      } else if (!streamUp && timer === null) {
        timer = window.setInterval(load, PERMISSIONS_REFETCH_MS);
      }
    };
    poll(isStreamLive());
    const offLive = onStreamLive(poll);

    // Every replica sends the signal, so a browser can hear it twice: fold repeats together
    let signal: number | null = null;
    let rolesChanged = false;
    const offSignal = onNotificationEvent((event) => {
      if (event.type !== 'permissions') return;
      rolesChanged ||= event.roles === true;
      if (signal !== null) return;
      signal = window.setTimeout(() => {
        signal = null;
        const roles = rolesChanged;
        rolesChanged = false;
        if (!roles) return load();
        // The roles live in the access token: a fresh one carries them (one refresh across tabs)
        void refresh(useAuthStore.getState().token ?? undefined).finally(load);
      }, PERMISSIONS_SIGNAL_MS);
    });

    window.addEventListener('focus', load);
    window.addEventListener(FORBIDDEN_EVENT, load);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      if (signal !== null) window.clearTimeout(signal);
      offLive();
      offSignal();
      window.removeEventListener('focus', load);
      window.removeEventListener(FORBIDDEN_EVENT, load);
    };
  }, [load]);

  const retry = useCallback(() => {
    setLoaded((prev) => ({ ...prev, status: 'loading', error: undefined }));
    load();
  }, [load]);

  const state = useMemo(() => ({ ...loaded, retry, refresh: load }), [loaded, retry, load]);

  return (
    <PermissionsContext.Provider value={state}>
      <AbilityProvider value={loaded.ability}>{children}</AbilityProvider>
    </PermissionsContext.Provider>
  );
}
