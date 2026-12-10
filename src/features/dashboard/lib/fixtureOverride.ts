import { FIXTURE_NAMES, type FixtureName } from '../fixtures/dashboardFixtures';

const STORAGE_KEY = 'vrms.dev.dashboardFixture';

function isFixtureName(value: string | null): value is FixtureName {
  return FIXTURE_NAMES.some((name) => name === value);
}

/** Development only: `?dash=chief` picks a made up board, kept for the tab; `?dash=real` goes back. */
export function readFixtureOverride(fromUrl: string | null): FixtureName | null {
  if (!import.meta.env.DEV) return null;
  try {
    if (isFixtureName(fromUrl)) sessionStorage.setItem(STORAGE_KEY, fromUrl);
    else if (fromUrl === 'real') sessionStorage.removeItem(STORAGE_KEY);
    const stored = sessionStorage.getItem(STORAGE_KEY);
    return isFixtureName(stored) ? stored : null;
  } catch {
    return isFixtureName(fromUrl) ? fromUrl : null;
  }
}
