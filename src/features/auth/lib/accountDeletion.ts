import { isAxiosError } from 'axios';
import { z } from 'zod';
import { getApiErrorMessage } from '../../../lib/api/errors';

// The My profile Delete account card and its dialog: the person deletes their own account at
// once, with their password. No admin review, no undo.

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password.'),
});

export type DeleteAccountValues = z.infer<typeof deleteAccountSchema>;

/** What happens, in the dialog. The erase delay is the suite default. */
export const DELETION_STEPS = [
  'Your account is deleted at once, and you are signed out of every WeLinc system.',
  'The tickets you work on lose you as a mechanic, and your Chief and Admin are told.',
  '30 days later your name, email, phone and picture are erased. Records that mention you will say “Deleted user”.',
] as const;

/** Server refusals the dialog explains in its own words (not the password ones). */
export function deleteFailure(err: unknown): string {
  const code = isAxiosError<{ code?: string }>(err) ? err.response?.data?.code : undefined;
  if (code === 'IS_SUITE_ADMIN') {
    return 'You are a suite admin. Ask another suite admin to remove your suite admin role first.';
  }
  if (code === 'LAST_ADMIN') {
    return 'You are the last admin of one of your systems. Give another person the admin role first.';
  }
  if (code === 'RATE_LIMITED') return 'Too many tries. Wait a minute and try again.';
  return getApiErrorMessage(err, 'We couldn’t delete your account. Try again.');
}
