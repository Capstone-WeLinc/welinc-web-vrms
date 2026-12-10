import { useMemo, useState } from 'react';
import type { DeliveryFilters } from '../../../lib/api/deliveriesApi';
import { fixtureDeliveries } from '../fixtures/auditFixture';
import { demoState } from './useFixtureAudit';

// Milestone 1 only: stands in for the deliveries routes. Retry and Dismiss change the sample rows
// and nothing else. Milestone 3 replaces it.

export function useFixtureDeliveries(filters: DeliveryFilters, today: string, garageName: string | undefined) {
  const [all, setAll] = useState(() => fixtureDeliveries(today));
  const [demo, setDemo] = useState(demoState);
  const inGarage = useMemo(() => all.filter((row) => !garageName || row.garageName === garageName), [all, garageName]);
  const rows = inGarage.filter(
    (row) =>
      (!filters.status || row.status === filters.status) &&
      (!filters.target || row.target === filters.target) &&
      (!filters.kind || row.kind === filters.kind) &&
      // Email and phone messages that did not fail show only when asked for
      (filters.target || filters.kind || row.status === 'FAILED' || (row.target !== 'EMAIL' && row.target !== 'PUSH')),
  );

  const change = (id: string, patch: Partial<(typeof all)[number]>) =>
    setAll((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return {
    status: demo === 'loading' || demo === 'error' ? demo : ('ready' as const),
    reload: () => setDemo(null),
    rows,
    failedCount: inGarage.filter((row) => row.status === 'FAILED').length,
    detailOf: (id: string) => all.find((row) => row.id === id) ?? null,
    retry: (id: string) => {
      const row = all.find((item) => item.id === id);
      if (row) change(id, { status: 'PENDING', attempts: 0, manualRetryCount: row.manualRetryCount + 1 });
    },
    dismiss: (id: string, reason: string) => change(id, { status: 'DISMISSED', dismissReason: reason }),
  };
}

export type DeliveriesData = ReturnType<typeof useFixtureDeliveries>;
