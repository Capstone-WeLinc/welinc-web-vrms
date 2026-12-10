import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred, flush, renderHook } from '../../../test/hookHarness';
import { getAuditChoices } from '../../../lib/api/auditApi';
import { useAuditChoices } from './useAuditChoices';

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../lib/api/auditApi', () => ({ getAuditChoices: vi.fn() }));

const get = vi.mocked(getAuditChoices);
const choices = (roles: string[]) => ({ roles }) as never;
const render = () => renderHook(useAuditChoices, undefined as string | undefined);

beforeEach(() => get.mockReset());

describe('useAuditChoices', () => {
  it('offers retry only after a failure', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce(choices(['ADMIN']));
    const hook = render();
    expect(hook.current.retry).toBeUndefined();
    await flush();
    expect(hook.current.choices).toBeNull();
    hook.current.retry!();
    expect(hook.current.retry).toBeUndefined();
    await flush();
    expect(hook.current.choices).toEqual({ roles: ['ADMIN'] });
    expect(hook.current.retry).toBeUndefined();
  });

  it('drops a late answer for an earlier garage', async () => {
    const slow = deferred<never>();
    get.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(choices(['NEW']));
    const hook = render();
    hook.update('g1');
    await flush();
    slow.resolve(choices(['OLD']));
    await flush();
    expect(hook.current.choices).toEqual({ roles: ['NEW'] });
  });
});
