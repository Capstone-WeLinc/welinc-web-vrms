import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, flush, renderHook } from '../../../test/hookHarness';
import { getDelivery } from '../../../lib/api/deliveriesApi';
import { useDelivery } from './useDelivery';

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../lib/api/deliveriesApi', () => ({ getDelivery: vi.fn() }));

const get = vi.mocked(getDelivery);
const message = (id: string, status = 'PENDING') => ({ id, status }) as never;
const render = () =>
  renderHook(({ id, stamp }: { id: string | null; stamp: string }) => useDelivery(id, stamp), { id: 'a' as string | null, stamp: '1' });

beforeEach(() => get.mockReset());

describe('useDelivery', () => {
  it('reads a 404 as a missing message', async () => {
    get.mockRejectedValueOnce(new AxiosError('failed', undefined, undefined, undefined, { status: 404 } as AxiosResponse));
    const hook = render();
    await flush();
    expect(hook.current.state.status).toBe('missing');
  });

  it('keeps what it shows while a moved row refetches', async () => {
    get.mockResolvedValueOnce(message('a'));
    const hook = render();
    await flush();
    const next = deferred<never>();
    get.mockReturnValueOnce(next.promise);
    hook.update({ id: 'a', stamp: '2' });
    expect(hook.current.state).toMatchObject({ status: 'ready', delivery: { status: 'PENDING' } });
    next.resolve(message('a', 'SENT'));
    await flush();
    expect(hook.current.state).toMatchObject({ delivery: { status: 'SENT' } });
  });

  it('drops a late answer and shows what an action answered', async () => {
    const slow = deferred<never>();
    get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(message('b'));
    const hook = render();
    hook.update({ id: 'b', stamp: '1' });
    await flush();
    slow.resolve(message('a'));
    await flush();
    expect(hook.current.state).toMatchObject({ delivery: { id: 'b' } });
    hook.current.replace(message('b', 'DISMISSED'));
    expect(hook.current.state).toMatchObject({ delivery: { status: 'DISMISSED' } });
    expect(get).toHaveBeenCalledTimes(2);
  });
});
