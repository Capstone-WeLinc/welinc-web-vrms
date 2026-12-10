import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, flush, renderHook } from '../../../test/hookHarness';
import { getAuditLog } from '../../../lib/api/auditApi';
import { DEFAULT_FILTERS } from '../lib/auditQuery';
import { useAuditLog } from './useAuditLog';

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../lib/api/auditApi', () => ({ getAuditLog: vi.fn() }));

const get = vi.mocked(getAuditLog);
const page = (id: string, nextCursor: string | null = null, total: number | null = 1) =>
  ({ data: [{ id }], nextCursor, total }) as never;
const render = () => renderHook((garage: string | undefined) => useAuditLog(DEFAULT_FILTERS, '2026-12-10', garage), undefined as string | undefined);
const ids = (hook: ReturnType<typeof render>) => hook.current.rows.map((row) => row.id);

beforeEach(() => get.mockReset());

describe('useAuditLog', () => {
  it('drops a late answer for earlier filters', async () => {
    const slow = deferred<never>();
    get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(page('new'));
    const hook = render();
    hook.update('g1');
    await flush();
    slow.resolve(page('old'));
    await flush();
    expect(ids(hook)).toEqual(['new']);
  });

  it('adds the next page once, by cursor, and keeps the total', async () => {
    get.mockResolvedValueOnce(page('a', 'c1', 2));
    const hook = render();
    await flush();
    get.mockResolvedValueOnce(page('b', null, null));
    const first = hook.current.loadOlder();
    expect(await hook.current.loadOlder()).toBeNull();
    await first;
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1][0]).toMatchObject({ cursor: 'c1' });
    expect(ids(hook)).toEqual(['a', 'b']);
    expect(hook.current.total).toBe(2);
    expect(hook.current.hasOlder).toBe(false);
  });

  it('says when an older page failed and lets it be asked again', async () => {
    get.mockResolvedValueOnce(page('a', 'c1'));
    const hook = render();
    await flush();
    get.mockRejectedValueOnce(new Error('down'));
    expect(await hook.current.loadOlder()).toBeNull();
    expect(hook.current.olderFailed).toBe(true);
    get.mockResolvedValueOnce(page('b'));
    await hook.current.loadOlder();
    expect(hook.current.olderFailed).toBe(false);
    expect(ids(hook)).toEqual(['a', 'b']);
  });

  it('retries a failed first page', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(page('a'));
    const hook = render();
    await flush();
    expect(hook.current.status).toBe('error');
    hook.current.retry();
    expect(hook.current.status).toBe('loading');
    await flush();
    expect(ids(hook)).toEqual(['a']);
  });
});
