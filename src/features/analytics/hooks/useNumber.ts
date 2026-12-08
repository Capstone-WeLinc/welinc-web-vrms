import { useCallback, useEffect, useState } from 'react';
import type {
  AiOutcomes,
  AnalyticsNumberDetail,
  AnalyticsQueryParams,
  NumberKey,
} from '@/lib/api/analyticsApi';
import { getApiErrorMessage } from '@/lib/api/errors';
import {
  getFixtureAiOutcomes,
  getFixtureNumberDetail,
  type FixtureAccessOptions,
} from '../lib/fixture';

export type NumberDetailLoader = (
  key: NumberKey,
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions,
) => Promise<AnalyticsNumberDetail>;

/** Swapped for the `/vrms/analytics/numbers/:key` API call in Milestone 4. */
function fetchNumber(
  key: NumberKey,
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions,
): Promise<AnalyticsNumberDetail> {
  return Promise.resolve().then(() => getFixtureNumberDetail(key, params, access));
}

/** Swapped for `getAiOutcomes(outcomesRange(period))` in Milestone 4. */
function fetchAiDetails(period: { from: string; to: string }): Promise<AiOutcomes> {
  return Promise.resolve().then(() => getFixtureAiOutcomes(period));
}

interface Settled<T> {
  requestId: string;
  data: T | null;
  error: string;
}

export function useNumber(
  key: NumberKey | null,
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions = {},
  loader: NumberDetailLoader = fetchNumber,
) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AnalyticsNumberDetail> | null>(null);

  const period = params.period;
  const from = params.from;
  const to = params.to;
  const garageId = params.garageId;
  const categoryId = params.categoryId;
  const canViewCosts = access.canViewCosts ?? true;
  const canViewOutsourceCosts = access.canViewOutsourceCosts ?? true;
  const aiOn = access.aiOn ?? true;

  const requestId = key
    ? [
        attempt,
        key,
        period ?? '',
        from ?? '',
        to ?? '',
        garageId ?? '',
        categoryId ?? '',
        canViewCosts ? '1' : '0',
        canViewOutsourceCosts ? '1' : '0',
        aiOn ? '1' : '0',
      ].join('|')
    : '';

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const reqParams: AnalyticsQueryParams = {
      ...(period ? { period } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(garageId ? { garageId } : {}),
      ...(categoryId ? { categoryId } : {}),
    };
    const reqAccess: FixtureAccessOptions = {
      canViewCosts,
      canViewOutsourceCosts,
      aiOn,
    };

    loader(key, reqParams, reqAccess)
      .then((data) => {
        if (!cancelled) {
          setSettled({ requestId, data, error: '' });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSettled({
            requestId,
            data: null,
            error: getApiErrorMessage(err, 'This number could not be loaded.'),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    key,
    requestId,
    period,
    from,
    to,
    garageId,
    categoryId,
    canViewCosts,
    canViewOutsourceCosts,
    aiOn,
    loader,
  ]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  if (!key) {
    return { data: null, loading: false, error: '', retry };
  }

  const current = settled?.requestId === requestId ? settled : null;
  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? '',
    retry,
  };
}

export function useAiDetails(
  period: { from: string; to: string } | null,
  enabled: boolean,
  loader: (p: { from: string; to: string }) => Promise<AiOutcomes> = fetchAiDetails,
) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AiOutcomes> | null>(null);

  const from = period?.from ?? '';
  const to = period?.to ?? '';
  const active = enabled && Boolean(from && to);
  const requestId = active ? `${attempt}|${from}|${to}` : '';

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    loader({ from, to })
      .then((data) => {
        if (!cancelled) setSettled({ requestId, data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) {
          setSettled({
            requestId,
            data: null,
            error: getApiErrorMessage(err, 'AI details could not be loaded.'),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active, requestId, from, to, loader]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  if (!active) {
    return { data: null, loading: false, error: '', retry };
  }

  const current = settled?.requestId === requestId ? settled : null;
  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? '',
    retry,
  };
}
