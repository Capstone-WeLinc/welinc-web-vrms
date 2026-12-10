import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, flush, renderHook } from '../../../test/hookHarness';
import { getDeliveries } from '../../../lib/api/deliveriesApi';
import { useDeliveries } from './useDeliveries';

const live = vi.hoisted(() => ({ refresh: () => Promise.resolve() as Promise<unknown> }));

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../lib/api/deliveriesApi', () => ({ getDeliveries: vi.fn() }));
vi.mock('../../../hooks/useLiveRefresh', () => ({
  useLiveRefresh: (refresh: () => Promise<unknown>) => {
    live.refresh = refresh;
  },
}));

const get = vi.mocked(getDeliveries);
const list = (id: string, failedCount = 0) => ({ items: [{ id }], failedCount }) as never;
const render = () =>
  renderHook((garage: string | undefined) => useDeliveries({}, garage, true), undefined as string | undefined);
const ids = (hook: ReturnType<typeof render>) => hook.current.rows.map((row) => row.id);

beforeEach(() => get.mockReset());

describe('useDeliveries', () => {
  it('drops a late answer for an earlier garage', async () => {
    const slow = deferred<never>();
    get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(list('new', 1));
    const hook = render();
    hook.update('g1');
    await flush();
    slow.resolve(list('old', 9));
    await flush();
    expect(ids(hook)).toEqual(['new']);
    expect(hook.current.failedCount).toBe(1);
  });

  it('refreshes in place and keeps the failed count while the next list loads', async () => {
    get.mockResolvedValueOnce(list('a', 2));
    const hook = render();
    await flush();
    get.mockResolvedValueOnce(list('b', 3));
    await live.refresh();
    expect(ids(hook)).toEqual(['b']);
    get.mockReturnValueOnce(deferred<never>().promise);
    hook.update('g1');
    expect(hook.current.status).toBe('loading');
    expect(hook.current.failedCount).toBe(3);
  });

  it('loads again after a failure', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(list('a'));
    const hook = render();
    await flush();
    expect(hook.current.status).toBe('error');
    hook.current.reload();
    await flush();
    expect(ids(hook)).toEqual(['a']);
  });
});
