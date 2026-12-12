import type { ReferralStatus } from '../../../lib/api/referralsApi';

// Spec 0029, AC-7: the Referrals page's fixed words and address (list board r1, Referrals A).

/** The page's filter. The server keeps two kinds of accepted referral; a chief reads them as one. */
export type ReferralTab = 'WAITING' | 'ACCEPTED' | 'DECLINED';

export const REFERRAL_TABS: ReferralTab[] = ['WAITING', 'ACCEPTED', 'DECLINED'];

export const REFERRAL_TAB_LABEL: Record<ReferralTab, string> = {
  WAITING: 'Waiting',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
};

/** The server statuses each tab reads; `GET /vrms/referrals` takes one per call. */
export const REFERRAL_TAB_STATUSES: Record<ReferralTab, ReferralStatus[]> = {
  WAITING: ['WAITING'],
  ACCEPTED: ['OPENED_TICKET', 'ADDED_TO_TICKET'],
  DECLINED: ['REJECTED'],
};

export const REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = {
  WAITING: 'Waiting',
  OPENED_TICKET: 'Accepted, ticket opened',
  ADDED_TO_TICKET: 'Accepted, added to a ticket',
  REJECTED: 'Declined',
};

/** Referrals is its own page, under Repair tickets in the sidebar. */
export const REFERRALS_PATH = '/repairs/referrals';

/** `?status=`: a tab, or a server status from an older link. */
export function referralTabParam(raw: string | null): ReferralTab {
  return REFERRAL_TABS.find((tab) => tab === raw || REFERRAL_TAB_STATUSES[tab].some((status) => status === raw)) ?? 'WAITING';
}

/** `?status=` (Waiting is the default, left out) and `?referral=` (the open sheet). */
export function readReferralsSearch(params: URLSearchParams) {
  const referral = params.get('referral')?.trim();
  return { tab: referralTabParam(params.get('status')), referralId: referral ? referral : null };
}

export function referralsSearch({ tab, referralId }: { tab: ReferralTab; referralId: string | null }) {
  const params = new URLSearchParams();
  if (tab !== 'WAITING') params.set('status', tab);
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
    tab: referralTabParam(params.get('referralStatus')),
    referralId: params.get('referral')?.trim() || null,
  }).toString();
  return search ? `${REFERRALS_PATH}?${search}` : REFERRALS_PATH;
}
