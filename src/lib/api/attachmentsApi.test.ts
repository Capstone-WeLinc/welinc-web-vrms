import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ delete: vi.fn() }));
vi.mock('./axios', () => ({ default: api }));

import { removeAttachment } from './attachmentsApi';

describe('removeAttachment', () => {
  beforeEach(() => {
    api.delete.mockReset();
    api.delete.mockResolvedValue({ data: undefined });
  });

  it('sends no body for a plain remove, as before', async () => {
    await removeAttachment('t1', 'a1');
    expect(api.delete).toHaveBeenCalledWith('/vrms/repairs/t1/attachments/a1', undefined);
  });

  it('sends the reason for an After photo on an unlocked closed ticket', async () => {
    await removeAttachment('t1', 'a1', 'Wrong truck in this photo');
    expect(api.delete).toHaveBeenCalledWith('/vrms/repairs/t1/attachments/a1', { data: { reason: 'Wrong truck in this photo' } });
  });
});
