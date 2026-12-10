import { AxiosError, type AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, flush, renderHook } from '../../../test/hookHarness';
import { getAuditRow } from '../../../lib/api/auditApi';
import { useAuditRow } from './useAuditRow';

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../lib/api/auditApi', () => ({ getAuditRow: vi.fn() }));

const get = vi.mocked(getAuditRow);
const detail = (id: string) => ({ id }) as never;
const failed = (status: number) =>
  new AxiosError('failed', undefined, undefined, undefined, { status, data: {} } as AxiosResponse);
const render = (id: string | null) => renderHook(useAuditRow, id);

beforeEach(() => get.mockReset());

describe('useAuditRow', () => {
  it('reads a 404 as a missing row', async () => {
    get.mockRejectedValueOnce(failed(404));
    const hook = render('x');
    await flush();
    expect(hook.current.status).toBe('missing');
  });

  it('offers retry for any other failure', async () => {
    get.mockRejectedValueOnce(failed(500)).mockResolvedValueOnce(detail('x'));
    const hook = render('x');
    await flush();
    const state = hook.current;
    if (state.status !== 'error') throw new Error(`expected an error, got ${state.status}`);
    state.retry();
    expect(hook.current.status).toBe('loading');
    await flush();
    expect(hook.current.status).toBe('ready');
  });

  it('keeps the run when the address takes the run id', async () => {
    get.mockResolvedValueOnce(detail('run'));
    const hook = render('inside');
    await flush();
    expect(hook.current).toMatchObject({ status: 'ready', detail: { id: 'run' } });
    hook.update('run');
    await flush();
    expect(hook.current).toMatchObject({ status: 'ready', detail: { id: 'run' } });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('drops a late answer for a row no longer open', async () => {
    const slow = deferred<never>();
    get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(detail('b'));
    const hook = render('a');
    hook.update('b');
    await flush();
    slow.resolve(detail('a'));
    await flush();
    expect(hook.current).toMatchObject({ detail: { id: 'b' } });
  });
});
