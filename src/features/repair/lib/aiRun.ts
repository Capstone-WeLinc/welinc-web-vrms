/** Why a manual AI run can't start now, or null when it can (spec 0042, AC-3). */
export function aiRunReason(status: { aiUsable: boolean; pausedUntil: string | null }, now = Date.now()): string | null {
  if (status.aiUsable) return null;
  if (!status.pausedUntil) return 'AI isn’t set up';
  const minutes = Math.max(1, Math.ceil((Date.parse(status.pausedUntil) - now) / 60_000));
  return `AI is paused, try again in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}`;
}
