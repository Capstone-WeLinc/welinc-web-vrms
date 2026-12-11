import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { deleteAccountSchema, deleteFailure } from './accountDeletion';

// covers: deleting your own account at once (password, IS_SUITE_ADMIN, LAST_ADMIN)

function refused(code: string): AxiosError {
  const headers = new AxiosHeaders();
  return new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 409,
    statusText: 'Conflict',
    headers,
    config: { headers },
    data: { code },
  });
}

describe('deleteAccountSchema', () => {
  it('needs a password', () => {
    expect(deleteAccountSchema.safeParse({ password: '' }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({ password: 'secret' }).success).toBe(true);
  });
});

describe('deleteFailure', () => {
  it('explains the suite admin and last admin refusals', () => {
    expect(deleteFailure(refused('IS_SUITE_ADMIN'))).toMatch(/suite admin/);
    expect(deleteFailure(refused('LAST_ADMIN'))).toMatch(/Give another person the admin role first/);
  });
});
