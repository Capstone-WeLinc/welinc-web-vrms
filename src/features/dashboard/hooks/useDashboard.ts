import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../../context/toast';
import type { BackgroundCall } from '../../../lib/api/background';
import { useLiveRefresh } from '../../../hooks/useLiveRefresh';
import { getDashboard } from '../../../lib/api/dashboardApi';
import { getApiErrorMessage, getOtherGarage } from '../../../lib/api/errors';
import { useCan } from '../../../lib/permissions/usePermissions';
import type { DashboardResponse } from '../../../types/dashboard';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { dashboardFixture, type FixtureName } from '../fixtures/dashboardFixtures';
import { readFixtureOverride } from '../lib/fixtureOverride';

/** AC-5: ticket events inside this window make one refetch. */
const LIVE_WINDOW_MS = 2_000;
const LOAD_FAILED = 'The dashboard didn’t load.';

type Loaded = { key: string; data: DashboardResponse | null; error: string | null };

export interface Dashboard {
  /** Null while loading, and when the whole call failed (see `error`). */
  data: DashboardResponse | null;
  error: string | null;
  retry: () => void;
  /** Refetches quietly after a change made here; what is on screen stays if it fails. */
  refresh: () => Promise<void>;
  /** Development only: the made up response showing instead of the server's. */
  fixture: FixtureName | null;
}

/** Spec 0047: the one `GET /vrms/dashboard` call behind every board. */
export function useDashboard(): Dashboard {
  const seesAll = useCan('ticket.view_all');
  const picker = useGaragePicker();
  const { setGarage } = picker;
  const { showToast } = useToast();
  const [params] = useSearchParams();
  const [fixtureAt] = useState(() => Date.now());
  const fixture = readFixtureOverride(params.get('dash'));
  // Without `ticket.view_all` the server refuses a garage
  const garageId = seesAll ? picker.garageId : undefined;
  const key = garageId ?? '';
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const latest = useRef(0);

  const load = useCallback(
    async (quiet: boolean, background?: BackgroundCall) => {
      const call = ++latest.current;
      try {
        const data = await getDashboard(garageId, { quiet, ...background });
        if (call === latest.current) setLoaded({ key, data, error: null });
      } catch (err) {
        // A slower answer for an older pick says nothing about the page now
        if (call !== latest.current) return;
        // AC-2: the saved pick is no longer theirs. Dropping it changes `garageId`, which refetches once.
        if (garageId && getOtherGarage(err)) {
          setGarage(null);
          return;
        }
        setLoaded((prev) => (prev?.key === key && prev.data ? prev : { key, data: null, error: getApiErrorMessage(err, LOAD_FAILED) }));
        throw err;
      }
    },
    [garageId, key, setGarage],
  );

  useEffect(() => {
    if (!fixture) load(true).catch(() => undefined);
  }, [load, fixture]);

  // Another garage's numbers never show under this pick
  const current = loaded?.key === key ? loaded : null;
  const refresh = () => load(true);
  useLiveRefresh((call) => load(true, call), {
    enabled: !fixture && !!current?.data,
    mode: 'detail',
    windowMs: LIVE_WINDOW_MS,
    anyTicket: true,
  });

  const retry = () => {
    setLoaded((prev) => (prev?.data ? prev : null));
    load(true).catch((err) => showToast(getApiErrorMessage(err, LOAD_FAILED), 'error'));
  };

  if (import.meta.env.DEV && fixture) {
    return { data: dashboardFixture(fixture, fixtureAt), error: null, retry, refresh, fixture };
  }
  return { data: current?.data ?? null, error: current?.error ?? null, retry, refresh, fixture: null };
}
