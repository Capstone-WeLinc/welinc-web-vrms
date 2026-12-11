import type { ReferralStatus } from '../../../lib/api/referralsApi';

// Spec 0029, AC-7: the Referrals from VMMS page's fixed words and address.

export const REFERRAL_STATUSES: ReferralStatus[] = ['WAITING', 'OPENED_TICKET', 'ADDED_TO_TICKET', 'REJECTED'];

export const REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = {
  WAITING: 'Waiting',
  OPENED_TICKET: 'Ticket opened',
  ADDED_TO_TICKET: 'Added to ticket',
  REJECTED: 'Rejected',
};

/** Referrals from VMMS is its own page under Repair tickets (ticket list QA, Dec 2026). */
export const REFERRALS_PATH = '/repairs/referrals';

export function referralStatusParam(raw: string | null): ReferralStatus {
  return REFERRAL_STATUSES.includes(raw as ReferralStatus) ? (raw as ReferralStatus) : 'WAITING';
}

/** `?status=` (Waiting is the default, left out) and `?referral=` (the open sheet). */
export function readReferralsSearch(params: URLSearchParams) {
  const referral = params.get('referral')?.trim();
  return { status: referralStatusParam(params.get('status')), referralId: referral ? referral : null };
}

export function referralsSearch({ status, referralId }: { status: ReferralStatus; referralId: string | null }) {
  const params = new URLSearchParams();
  if (status !== 'WAITING') params.set('status', status);
  if (referralId) params.set('referral', referralId);
  return params;
}

/**
 * An old link to the Repairs page's former Referrals tab (`/repairs?view=referrals`, notifications
 * already sent): the same place on the new page, or null when the link is something else.
 */
export function legacyReferralsLink(params: URLSearchParams): string | null {
  if (params.get('view') !== 'referrals') return null;
  const search = referralsSearch({
    status: referralStatusParam(params.get('referralStatus')),
    referralId: params.get('referral')?.trim() || null,
  }).toString();
  return search ? `${REFERRALS_PATH}?${search}` : REFERRALS_PATH;
}
