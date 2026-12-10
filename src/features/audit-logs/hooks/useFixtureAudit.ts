import { useMemo, useState } from 'react';
import { FIXTURE_CHOICES, fixtureRows } from '../fixtures/auditFixture';
import { filterFixture } from '../fixtures/filterFixture';
import type { AuditFilterState } from '../lib/auditQuery';

// Milestone 1 only: stands in for the list, detail and choices routes. Milestone 3 replaces it.
// `?state=loading|error|older-error|choices-error` on load shows that state.

export const demoState = () => new URLSearchParams(window.location.search).get('state');

export function useFixtureAudit(filters: AuditFilterState, today: string, garageName: string | undefined) {
  const all = useMemo(() => fixtureRows(today), [today]);
  const [demo, setDemo] = useState(demoState);
  const ready = demo !== 'loading' && demo !== 'error';
  const shown = useMemo(() => filterFixture(all, filters, today, garageName), [all, filters, today, garageName]);
  return {
    status: ready ? ('ready' as const) : (demo as 'loading' | 'error'),
    olderFailed: demo === 'older-error',
    rows: useMemo(() => shown.map((row) => row.detail), [shown]),
    detailOf: (id: string) => all.find((row) => row.detail.id === id)?.detail ?? null,
    choices: demo === 'choices-error' ? null : FIXTURE_CHOICES,
    retry: () => setDemo(null),
  };
}
