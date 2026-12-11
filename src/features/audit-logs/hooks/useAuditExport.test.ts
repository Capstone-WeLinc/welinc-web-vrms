import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush, renderHook } from '../../../test/hookHarness';
import { showToast } from '../../../context/toast';
import { fetchAuditFile } from '../../../lib/api/auditApi';
import { downloadFile } from '../../reports/hooks/useReportExport';
import { useAuditExport } from './useAuditExport';

vi.mock('react', () => import('../../../test/hookHarness'));
vi.mock('../../../context/toast', () => ({ showToast: vi.fn() }));
vi.mock('../../../lib/api/auditApi', () => ({ fetchAuditFile: vi.fn() }));
vi.mock('../../reports/hooks/useReportExport', () => ({
  downloadFile: vi.fn(),
  exportMessage: () => Promise.resolve('Too many rows'),
}));

const params = { from: '2026-12-04', to: '2026-12-11' } as never;
const render = () => renderHook(useAuditExport, undefined as never);

beforeEach(() => vi.clearAllMocks());

describe('useAuditExport', () => {
  it('downloads the file and says so', async () => {
    vi.mocked(fetchAuditFile).mockResolvedValueOnce({ fileName: 'a.csv' } as never);
    const hook = render();
    const run = hook.current.run(params);
    expect(hook.current.busy).toBe(true);
    await run;
    expect(downloadFile).toHaveBeenCalledWith({ fileName: 'a.csv' });
    expect(showToast).toHaveBeenCalledWith('Audit log CSV downloaded', 'success');
    expect(hook.current.busy).toBe(false);
  });

  it('shows the server message with a Retry that asks again', async () => {
    vi.mocked(fetchAuditFile).mockRejectedValue(new Error('too large'));
    const hook = render();
    await hook.current.run(params);
    const [message, type, options] = vi.mocked(showToast).mock.calls[0];
    expect([message, type]).toEqual(['Too many rows', 'error']);
    (options!.action!.onClick as () => void)();
    await flush();
    expect(fetchAuditFile).toHaveBeenCalledTimes(2);
  });
});
