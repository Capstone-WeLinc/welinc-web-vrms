import { useCallback, useEffect, useState } from 'react';
import {
  getAnalyticsChoices,
  getAnalyticsNumbers,
  type AnalyticsChoices,
  type AnalyticsNumbersResponse,
  type AnalyticsQueryParams,
} from '@/lib/api/analyticsApi';
import { getApiErrorMessage } from '@/lib/api/errors';
import { applySettled, readRequestState, type Settled } from './requestState';

export interface AnalyticsAccess {
  canViewCosts?: boolean;
  canViewOutsourceCosts?: boolean;
  aiOn?: boolean;
}

export type NumbersLoader = (params: AnalyticsQueryParams) => Promise<AnalyticsNumbersResponse>;

export function fetchNumbers(params: AnalyticsQueryParams): Promise<AnalyticsNumbersResponse> {
  return getAnalyticsNumbers(params);
}

export function fetchChoices(): Promise<AnalyticsChoices> {
  return getAnalyticsChoices();
}

export function useNumbers(
  params: AnalyticsQueryParams,
  access: AnalyticsAccess = {},
  loader: NumbersLoader = fetchNumbers,
) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AnalyticsNumbersResponse> | null>(null);

  const period = params.period;
  const from = params.from;
  const to = params.to;
  const garageId = params.garageId;
  const categoryId = params.categoryId;
  const model = params.model;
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
    model ?? '',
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
      ...(model ? { model } : {}),
    };

    loader(reqParams)
      .then((data) => {
        if (!cancelled) {
          setSettled((prev) => applySettled(prev, requestId, { requestId, data, error: '' }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSettled((prev) =>
            applySettled(prev, requestId, {
              requestId,
              data: null,
              error: getApiErrorMessage(err, 'The numbers could not be loaded.'),
            }),
          );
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
    model,
    loader,
  ]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const state = readRequestState(settled, requestId);

  return {
    ...state,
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
        if (!cancelled) {
          setSettled((prev) => applySettled(prev, requestId, { requestId, data, error: '' }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSettled((prev) =>
            applySettled(prev, requestId, {
              requestId,
              data: null,
              error: getApiErrorMessage(err, 'Filter choices could not be loaded.'),
            }),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [requestId, loader]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const state = readRequestState(settled, requestId);
  return {
    choices: state.data ?? { garages: [], issueTypes: [], models: [] },
    loading: state.loading,
    error: state.error,
    retry,
  };
}
