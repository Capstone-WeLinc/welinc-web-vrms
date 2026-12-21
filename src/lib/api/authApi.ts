import api from './axios';
import { ManagedUser, SystemView } from '../../types';

/** `/auth/me`: the profile plus the address of a pending email change, or null (suite spec 0009, AC-20). */
export type CurrentUser = ManagedUser & { pendingEmail: string | null; profilePicture: string | null };

export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await api.get<CurrentUser>('/auth/me');
  return response.data;
}

/** Your photo's stored path, for the account menu. No toast: without it the menu shows initials. */
export async function getOwnPicture(): Promise<string | null> {
  const response = await api.get<CurrentUser>('/auth/me', { quiet: true });
  return response.data.profilePicture;
}

/** Suite spec 0021, AC-1: sets your photo and answers its stored path. */
export async function uploadOwnPicture(photo: File): Promise<string | null> {
  const body = new FormData();
  body.append('file', photo);
  const response = await api.post<{ profilePicture: string | null }>('/auth/profile/picture', body, {
    // The instance default is JSON, which would make axios turn the FormData into JSON
    headers: { 'Content-Type': 'multipart/form-data' },
    quiet: true,
  });
  return response.data.profilePicture;
}

/** Suite spec 0021, AC-3. */
export async function removeOwnPicture(): Promise<null> {
  await api.delete('/auth/profile/picture', { quiet: true });
  return null;
}

/** A started email change (AC-17). `users.email` stays the same until the code is used. */
export interface PendingEmailChange {
  pendingEmail: string;
  expiresAt: string;
  resendAfter: number;
}

/** Starts a change of your own email, or resends the code when `newEmail` is the pending one (AC-17, AC-19). */
export async function startEmailChange(payload: { newEmail: string; currentPassword: string }): Promise<PendingEmailChange> {
  const response = await api.post<PendingEmailChange>('/auth/profile/email', payload, { quiet: true });
  return response.data;
}

/** The code sent to the new address; the answer is your profile with the new email (AC-18). */
export async function verifyEmailChange(code: string): Promise<ManagedUser> {
  const response = await api.post<ManagedUser>('/auth/profile/email/verify', { code }, { quiet: true });
  return response.data;
}

/** Drops a pending email change; fine when there is none (AC-19). */
export async function cancelEmailChange(): Promise<void> {
  await api.delete('/auth/profile/email', { quiet: true });
}

/** Every system's roles in display order; public and cached for a minute (spec 0004, AC-16). */
export async function getSystems(): Promise<SystemView[]> {
  const response = await api.get<{ systems: SystemView[] }>('/auth/systems');
  return response.data.systems;
}

/** Name and contact only: your email changes through `startEmailChange` (suite spec 0009, AC-20). */
export async function updateOwnProfile(payload: { name?: string; contact?: string }): Promise<ManagedUser> {
  const response = await api.patch<ManagedUser>('/auth/profile', payload);
  return response.data;
}

export async function changeOwnPassword(payload: { currentPassword: string; newPassword: string; confirmPassword: string }): Promise<ManagedUser> {
  const response = await api.patch<ManagedUser>('/auth/profile/password', payload, { quiet: true });
  return response.data;
}

// Account deletion: the person deletes their own account at once, with their password

/**
 * `POST /auth/profile/delete-account`: soft deletes the account and ends every session. Errors:
 * WRONG_PASSWORD (attemptsLeft), ACCOUNT_LOCKED, IS_SUITE_ADMIN, LAST_ADMIN, RATE_LIMITED.
 */
export async function deleteOwnAccount(password: string): Promise<{ deletedAt: string }> {
  const response = await api.post<{ deletedAt: string }>('/auth/profile/delete-account', { password }, { quiet: true });
  return response.data;
}
