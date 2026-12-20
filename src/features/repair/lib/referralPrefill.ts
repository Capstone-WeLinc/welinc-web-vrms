import type { ReferralDetail, ReferralFinding } from '../../../lib/api/referralsApi';
import { readingSentence } from './inspection';
import { DESCRIPTION_LIMIT } from './repairFormSchema';

// Spec 0029 (child 0002), AC-8: the new ticket form filled from a VMMS referral. The truck, its
// garage, the odometer and one issue line per finding; the system and root cause stay for the
// Admin, and no driver is needed.

/**
 * "Label: note", or the label alone, then the reading when there is one (spec 0052, AC-18). Cut to
 * the description limit; a long note is cut first, so the reading always stays.
 */
export function findingDescription(finding: ReferralFinding): string {
  const text = finding.note ? `${finding.label}: ${finding.note}` : finding.label;
  if (!finding.measurement) return text.slice(0, DESCRIPTION_LIMIT);
  const reading = readingSentence(finding.measurement);
  const stop = /[.!?]$/.test(text) ? ' ' : '. ';
  return (text.slice(0, DESCRIPTION_LIMIT - stop.length - reading.length) + stop + reading).slice(0, DESCRIPTION_LIMIT);
}

/**
 * Spec 0052, AC-18: the garage the form starts with: where VMMS inspected the truck when this
 * person may open a ticket there, else the truck's own garage.
 */
export function referralGarageId(referral: Pick<ReferralDetail, 'details' | 'vehicle'>, garages: readonly { id: string }[]): string | null {
  const inspectedAt = referral.details?.garage?.id;
  if (inspectedAt && garages.some((garage) => garage.id === inspectedAt)) return inspectedAt;
  return referral.vehicle.garage?.id ?? null;
}

/** Why the form can't open a ticket from this referral, or null when it can. */
export function referralBlocker(referral: ReferralDetail): string | null {
  if (referral.status !== 'WAITING') return 'This referral was already handled.';
  if (referral.vehicle.openTicket) {
    return `This truck already has an open ticket, ${referral.vehicle.openTicket.repairNumber}. Add the findings there instead.`;
  }
  if (!referral.vehicle.isActive) return 'This truck was removed in VMMMS.';
  return null;
}
