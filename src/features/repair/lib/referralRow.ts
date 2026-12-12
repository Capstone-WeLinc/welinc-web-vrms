import type { ReferralRow } from '../../../lib/api/referralsApi';
import { formatClockTime, formatShortDate } from '../../../lib/utils/format';

// The Referrals list row (ticket list QA, Dec 2026): what a chief needs to triage a
// referral without opening it. Every triage field the server sends is read here and nowhere else,
// and a missing one reads as nothing, so an older server still shows a working row.

/**
 * A waiting referral turns red after this long. No setting covers referrals yet, so it is a fixed
 * day: a referral should be answered the day it arrives.
 */
export const REFERRAL_LATE_HOURS = 24;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** Make and model beside the plate ("Isuzu Elf NKR"), or null when the server sent neither. */
export function referralTruckModel(row: ReferralRow): string | null {
  const parts = [text(row.vehicle?.make), text(row.vehicle?.model)].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' ') : null;
}

/** The first finding and how many more ("+2 more findings"); null text when the server sent none. */
export function referralFinding(row: ReferralRow): { text: string | null; more: string | null } {
  const first = text(row.firstFinding);
  const count = Number.isFinite(row.findingsCount) ? Math.max(0, row.findingsCount) : 0;
  const findings = (n: number) => (n === 1 ? 'finding' : 'findings');
  if (!first) return { text: null, more: count > 0 ? `${count} ${findings(count)}` : null };
  if (count > 1) return { text: first, more: `+${count - 1} more ${findings(count - 1)}` };
  return { text: first, more: count === 1 ? '1 finding' : null };
}

export type SeverityTone = 'critical' | 'high' | 'neutral';

/** The highest severity as a pill: Critical solid red, High the gold tint, the rest neutral. */
export function referralSeverity(row: ReferralRow): { label: string; tone: SeverityTone } | null {
  const raw = text(row.topSeverity);
  if (!raw) return null;
  const upper = raw.toUpperCase();
  const label = upper.charAt(0) + upper.slice(1).toLowerCase().replace(/_/g, ' ');
  const tone: SeverityTone = upper === 'CRITICAL' ? 'critical' : upper === 'HIGH' ? 'high' : 'neutral';
  return { label, tone };
}

export function referralGarage(row: ReferralRow): string | null {
  return text(row.garage?.name);
}

/** "Waiting 26 h", in days from the second day, red past `REFERRAL_LATE_HOURS`. Only a waiting referral waits. */
export function referralWaiting(row: ReferralRow, now: number): { text: string; late: boolean } | null {
  if (row.status !== 'WAITING') return null;
  const received = Date.parse(row.receivedAt);
  if (!Number.isFinite(received)) return null;
  const waited = Math.max(0, now - received);
  const span =
    waited >= 2 * DAY_MS
      ? `${Math.floor(waited / DAY_MS)} d`
      : waited >= HOUR_MS
        ? `${Math.floor(waited / HOUR_MS)} h`
        : `${Math.floor(waited / MINUTE_MS)} min`;
  return { text: `Waiting ${span}`, late: waited >= REFERRAL_LATE_HOURS * HOUR_MS };
}

/** design.md Numbers: `Nov 30` (the year only outside this one) over `10:25`, Manila time. */
export function referralReceived(row: ReferralRow, now: Date = new Date()): { date: string; time: string } {
  return { date: formatShortDate(row.receivedAt, now), time: formatClockTime(row.receivedAt) };
}

/** Rows already shown keep their place; a page that repeats one (a referral arrived meanwhile) adds only the new ones. */
export function appendReferrals(shown: ReferralRow[], more: ReferralRow[]) {
  const seen = new Set(shown.map((row) => row.id));
  return [...shown, ...more.filter((row) => !seen.has(row.id))];
}
