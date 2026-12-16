import { useCallback, useEffect, useState } from 'react';
import {
  getAiOutcomes,
  getAnalyticsNumber,
  type AiOutcomes,
  type AnalyticsNumberDetail,
  type AnalyticsQueryParams,
  type NumberKey,
} from '@/lib/api/analyticsApi';
import { getApiErrorMessage } from '@/lib/api/errors';
import { outcomesRange } from '../lib/numbers';
import { applySettled, readRequestState, type Settled } from './requestState';
import type { AnalyticsAccess } from './useNumbers';

export type NumberDetailLoader = (
  key: NumberKey,
  params: AnalyticsQueryParams,
) => Promise<AnalyticsNumberDetail>;

export function fetchNumber(
  key: NumberKey,
  params: AnalyticsQueryParams,
): Promise<AnalyticsNumberDetail> {
  return getAnalyticsNumber(key, params);
}

export function fetchAiDetails(period: { from: string; to: string }): Promise<AiOutcomes> {
  return getAiOutcomes(outcomesRange(period));
}

export function useNumber(
  key: NumberKey | null,
  params: AnalyticsQueryParams,
  access: AnalyticsAccess = {},
  loader: NumberDetailLoader = fetchNumber,
) {
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<Settled<AnalyticsNumberDetail> | null>(null);

  const period = params.period;
  const from = params.from;
  const to = params.to;
  const garageId = params.garageId;
  const categoryId = params.categoryId;
  const model = params.model;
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
        model ?? '',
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
      ...(model ? { model } : {}),
    };

    loader(key, reqParams)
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
              error: getApiErrorMessage(err, 'This number could not be loaded.'),
            }),
          );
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
              error: getApiErrorMessage(err, 'AI details could not be loaded.'),
            }),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [active, requestId, from, to, loader]);

  const retry = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  const state = readRequestState(settled, requestId);
  return {
    ...state,
    retry,
  };
}
