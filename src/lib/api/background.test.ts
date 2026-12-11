import { describe, expect, it } from 'vitest';
import type { InternalAxiosRequestConfig } from 'axios';
import api from './axios';
import { BACKGROUND, BACKGROUND_HEADER } from './background';

// Spec 0050, AC-27: a fetch the app makes on its own says so; anything else sends no header.

async function headerOf(extra: { background?: boolean }) {
  let seen: string | undefined;
  await api.get('/vrms/x', {
    ...extra,
    adapter: async (config: InternalAxiosRequestConfig) => {
      seen = config.headers.get(BACKGROUND_HEADER) as string | undefined;
      return { data: null, status: 200, statusText: 'OK', headers: {}, config };
    },
  });
  return seen;
}

describe('X-VRMS-Background', () => {
  it('is exactly "1" on a background call', async () => {
    expect(await headerOf(BACKGROUND)).toBe('1');
  });

  it('is absent on any other call', async () => {
    expect(await headerOf({})).toBeUndefined();
    expect(await headerOf({ background: false })).toBeUndefined();
  });
});
