import { useCallback, useEffect, useState } from 'react';
import type {
  AnalyticsChoices,
  AnalyticsNumbersResponse,
  AnalyticsQueryParams,
} from '@/lib/api/analyticsApi';
import { getApiErrorMessage } from '@/lib/api/errors';
import {
  getFixtureChoices,
  getFixtureNumbers,
  type FixtureAccessOptions,
} from '../lib/fixture';

export type NumbersLoader = (
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions,
) => Promise<AnalyticsNumbersResponse>;

/** Swapped for the `/vrms/analytics/numbers` API call in Milestone 4. */
function fetchNumbers(
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions,
): Promise<AnalyticsNumbersResponse> {
  return Promise.resolve().then(() => getFixtureNumbers(params, access));
}

/** Swapped for the `/vrms/analytics/choices` API call in Milestone 4. */
function fetchChoices(): Promise<AnalyticsChoices> {
  return Promise.resolve().then(() => getFixtureChoices());
}

interface Settled<T> {
  requestId: string;
  data: T | null;
  error: string;
}

export function useNumbers(
  params: AnalyticsQueryParams,
  access: FixtureAccessOptions = {},
  loader: NumbersLoader = fetchNumbers,
) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AnalyticsNumbersResponse> | null>(null);

  const period = params.period;
  const from = params.from;
  const to = params.to;
  const garageId = params.garageId;
  const categoryId = params.categoryId;
  const canViewCosts = access.canViewCosts ?? true;
  const canViewOutsourceCosts = access.canViewOutsourceCosts ?? true;
  const aiOn = access.aiOn ?? true;

  const requestId = [
    attempt,
    period ?? '',
    from ?? '',
    to ?? '',
    garageId ?? '',
    categoryId ?? '',
    canViewCosts ? '1' : '0',
    canViewOutsourceCosts ? '1' : '0',
    aiOn ? '1' : '0',
  ].join('|');

  useEffect(() => {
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

    loader(reqParams, reqAccess)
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
            error: getApiErrorMessage(err, 'The numbers could not be loaded.'),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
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

  const current = settled?.requestId === requestId ? settled : null;

  return {
    data: current?.data ?? null,
    loading: current === null,
    error: current?.error ?? '',
    retry,
  };
}

export function useAnalyticsChoices(loader: () => Promise<AnalyticsChoices> = fetchChoices) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AnalyticsChoices> | null>(null);
  const requestId = String(attempt);

  useEffect(() => {
    let cancelled = false;
    loader()
      .then((data) => {
        if (!cancelled) setSettled({ requestId, data, error: '' });
      })
      .catch((err) => {
        if (!cancelled) {
          setSettled({
            requestId,
            data: null,
            error: getApiErrorMessage(err, 'Filter choices could not be loaded.'),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [requestId, loader]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const current = settled?.requestId === requestId ? settled : null;
  return {
    choices: current?.data ?? { garages: [], issueTypes: [] },
    loading: current === null,
    error: current?.error ?? '',
    retry,
  };
}
