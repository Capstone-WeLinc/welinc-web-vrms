import { useMemo } from 'react';
import { FIXTURE_CHOICES, fixtureRows } from '../fixtures/auditFixture';
import { filterFixture } from '../fixtures/filterFixture';
import type { AuditFilterState } from '../lib/auditQuery';

// Milestone 1 only: stands in for the list, detail and choices routes. Milestone 3 replaces it.

export function useFixtureAudit(filters: AuditFilterState, today: string, garageName: string | undefined) {
  const all = useMemo(() => fixtureRows(today), [today]);
  const shown = useMemo(() => filterFixture(all, filters, today, garageName), [all, filters, today, garageName]);
  return {
    rows: useMemo(() => shown.map((row) => row.detail), [shown]),
    detailOf: (id: string) => all.find((row) => row.detail.id === id)?.detail ?? null,
    choices: FIXTURE_CHOICES,
  };
}
