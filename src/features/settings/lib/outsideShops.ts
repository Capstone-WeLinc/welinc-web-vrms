import type { ShopNumbers, ShopPeriod } from '../../../lib/api/outsourceApi';
import type { OutsourceJobState } from '../../../types';

// Spec 0038, 0001 AC-9 to AC-12: the Outside shops section's wording, pure for tests.

export const SHOP_PERIODS: { value: ShopPeriod; label: string }[] = [
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'Last 3 months' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
];

export const NO_RETURNS = 'No returns yet';

/** "4.0 days (4.0 promised)", or the AC-10 note when the shop has no closed job. */
export function daysText(shop: Pick<ShopNumbers, 'avgDaysAtShop' | 'avgDaysPromised'>): string {
  if (shop.avgDaysAtShop == null || shop.avgDaysPromised == null) return NO_RETURNS;
  return `${shop.avgDaysAtShop.toFixed(1)} days (${shop.avgDaysPromised.toFixed(1)} promised)`;
}

export function onTimeText(share: number | null): string {
  return share == null ? NO_RETURNS : `${Math.round(share * 100)}%`;
}

/** 0001 AC-11: the contact lines, or the note while VMMS has none. */
export function contactText(contact: ShopNumbers['contact']): string {
  if (!contact) return 'Contact details not in VMMS yet';
  return [contact.contactPerson, contact.phone, contact.address].filter(Boolean).join(', ');
}

export const JOB_STATE_LABEL: Record<OutsourceJobState, string> = {
  AT_SHOP: 'At the shop',
  AWAITING_APPROVAL: 'Waiting for approval',
  CLOSED: 'Closed',
  PULLED_BACK: 'Brought back',
  CANCELLED: 'Cancelled',
};
