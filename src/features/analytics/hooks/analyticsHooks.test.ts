import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/axios', () => ({ default: api }));

import { applySettled, readRequestState, type Settled } from './requestState';
import { fetchAiDetails, fetchNumber } from './useNumber';
import { fetchChoices, fetchNumbers } from './useNumbers';

describe('analytics hook loaders (Task 10)', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('calls GET /vrms/analytics/numbers with query params', async () => {
    const payload = {
      period: {
        from: '2026-06-01',
        to: '2026-12-01',
        previousFrom: '2025-12-01',
        previousTo: '2026-06-01',
      },
      minRepairs: 5,
      numbers: [],
    };
    api.get.mockResolvedValue({ data: payload });

    const res = await fetchNumbers({ period: 'last_6_months', garageId: 'g-1' });
    expect(api.get).toHaveBeenCalledWith('/vrms/analytics/numbers', {
      params: { period: 'last_6_months', garageId: 'g-1' },
    });
    expect(res).toEqual(payload);
  });

  it('calls GET /vrms/analytics/numbers/:key with query params', async () => {
    const payload = {
      period: {
        from: '2026-06-01',
        to: '2026-12-01',
        previousFrom: '2025-12-01',
        previousTo: '2026-06-01',
      },
      minRepairs: 5,
      bucket: 'month',
      value: 2.3,
      sample: 40,
      previous: 2.5,
      previousSample: 35,
      series: [],
      garages: [],
      issueTypes: [],
      trucks: [],
    };
    api.get.mockResolvedValue({ data: payload });

    const res = await fetchNumber('days', { period: 'custom', from: '2026-06-01', to: '2026-12-01' });
    expect(api.get).toHaveBeenCalledWith('/vrms/analytics/numbers/days', {
      params: { period: 'custom', from: '2026-06-01', to: '2026-12-01' },
    });
    expect(res).toEqual(payload);
  });

  it('calls GET /vrms/analytics/choices quietly', async () => {
    const payload = { garages: [{ id: 'g-1', name: 'Marikina' }], issueTypes: [] };
    api.get.mockResolvedValue({ data: payload });

    const res = await fetchChoices();
    expect(api.get).toHaveBeenCalledWith('/vrms/analytics/choices', { quiet: true });
    expect(res).toEqual(payload);
  });

  it('calls GET /vrms/ai/outcomes through outcomesRange (exclusive to minus 1 ms)', async () => {
    const payload = {
      from: '2026-05-31T16:00:00.000Z',
      to: '2026-11-30T15:59:59.999Z',
      headline: { usedRate: 68, shown: 40, used: 27 },
      details: {
        repeatAfterUseRate: 8,
        calls: { total: 120, failures: 1, averageMs: 850, byFeature: {}, from: '2026-05-31T16:00:00.000Z', coversPeriod: true },
        flagsByReason: {},
        topFixes: [],
      },
    };
    api.get.mockResolvedValue({ data: payload });

    const res = await fetchAiDetails({ from: '2026-06-01', to: '2026-12-01' });
    expect(api.get).toHaveBeenCalledWith('/vrms/ai/outcomes', {
      params: {
        from: '2026-05-31T16:00:00.000Z',
        to: '2026-11-30T15:59:59.999Z',
      },
    });
    expect(res).toEqual(payload);
  });
});

describe('requestState loading, error, retry, and late-answer rules (AC-18)', () => {
  it('starts loading with no stale data when choice or retry changes requestId', () => {
    expect(readRequestState(null, '0|days')).toEqual({
      data: null,
      loading: true,
      error: '',
    });

    const settledDays: Settled<number> = { requestId: '0|days', data: 2.4, error: '' };
    expect(readRequestState(settledDays, '0|days')).toEqual({
      data: 2.4,
      loading: false,
      error: '',
    });

    // Switching to another number hides the earlier figure while the new one loads
    expect(readRequestState(settledDays, '0|repeat')).toEqual({
      data: null,
      loading: true,
      error: '',
    });
  });

  it('keeps data null on failure and returns to loading when retried', () => {
    const failed: Settled<number> = {
      requestId: '0|days',
      data: null,
      error: 'Gateway unavailable',
    };
    expect(readRequestState(failed, '0|days')).toEqual({
      data: null,
      loading: false,
      error: 'Gateway unavailable',
    });

    // Retry bumps attempt -> 1|days
    expect(readRequestState(failed, '1|days')).toEqual({
      data: null,
      loading: true,
      error: '',
    });
  });

  it('ignores a slow answer or slow failure from an earlier choice', () => {
    const newer: Settled<string> = { requestId: '0|repeat', data: '7.9%', error: '' };

    // Earlier choice 0|days arrives late
    const afterLateSuccess = applySettled(newer, '0|repeat', {
      requestId: '0|days',
      data: '2.4',
      error: '',
    });
    expect(afterLateSuccess).toBe(newer);

    const afterLateError = applySettled(newer, '0|repeat', {
      requestId: '0|days',
      data: null,
      error: 'Timed out',
    });
    expect(afterLateError).toBe(newer);
  });

  it('is idle when disabled (empty requestId)', () => {
    expect(readRequestState(null, '')).toEqual({
      data: null,
      loading: false,
      error: '',
    });
  });
});
