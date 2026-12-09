import { useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { useCan } from '../../../lib/permissions/usePermissions';
import type { DashboardResponse } from '../../../types/dashboard';
import { dashboardFixture, FIXTURE_NAMES, type FixtureName } from '../fixtures/dashboardFixtures';

const STORAGE_KEY = 'vrms.dev.dashboardFixture';

function isFixtureName(value: string | null): value is FixtureName {
  return FIXTURE_NAMES.some((name) => name === value);
}

/** Development only: `?dash=chief` picks a fixture, kept for the tab until another is picked. */
function readOverride(fromUrl: string | null): FixtureName | null {
  if (!import.meta.env.DEV) return null;
  try {
    if (isFixtureName(fromUrl)) sessionStorage.setItem(STORAGE_KEY, fromUrl);
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return isFixtureName(stored) ? stored : null;
  } catch {
    return isFixtureName(fromUrl) ? fromUrl : null;
  }
}

export interface Dashboard {
  /** Null while loading. */
  data: DashboardResponse | null;
  retry: () => void;
  fixture: FixtureName;
}

/** The page's one source. Facade (spec 0047, step 1): fixtures stand in for `GET /vrms/dashboard`. */
export function useDashboard(): Dashboard {
  const works = useCan('ticket.work');
  const seesAll = useCan('ticket.view_all');
  const verifies = useCan('ticket.verify');
  const administers = useCan('ticket.administer');
  const picker = useGaragePicker();
  const [params] = useSearchParams();
  const { key } = useLocation();
  const [loadedAt, setLoadedAt] = useState(() => Date.now());

  const oneGarage = picker.garageId !== undefined || picker.mode === 'single';
  const byKeys: FixtureName =
    works && !seesAll ? 'mechanic' : !oneGarage ? 'admin' : verifies && !administers ? 'chief' : 'admin-garage';
  void key; // a new `?dash=` is a new location, so this render reads it
  const fixture = readOverride(params.get('dash')) ?? byKeys;

  return { data: dashboardFixture(fixture, loadedAt), retry: () => setLoadedAt(Date.now()), fixture };
}
