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

/** The average time against the promise, or null when the shop has no closed job (AC-10). */
export function averageDays(shop: Pick<ShopNumbers, 'avgDaysAtShop' | 'avgDaysPromised'>): { took: string; promised: string } | null {
  if (shop.avgDaysAtShop == null || shop.avgDaysPromised == null) return null;
  return { took: `${shop.avgDaysAtShop.toFixed(1)} days`, promised: `${shop.avgDaysPromised.toFixed(1)} promised` };
}

export function onTimeText(share: number | null): string {
  return share == null ? NO_RETURNS : `${Math.round(share * 100)}%`;
}

/** 0001 AC-11: said while VMMS has no contact for the shop. */
export const NO_CONTACT = 'Contact details not in VMMMS yet';

/** A phone number as VMMS wrote it, for a tel: link. Null when it holds no number to dial. */
export function dialable(phone: string | null): string | null {
  const digits = phone?.replace(/[^\d+]/g, '') ?? '';
  return /^\+?\d{7,15}$/.test(digits) ? digits : null;
}

/** A list this long gets a search box. */
export const SHOP_SEARCH_FROM = 9;

export const JOB_STATE_LABEL: Record<OutsourceJobState, string> = {
  AT_SHOP: 'At the shop',
  AWAITING_APPROVAL: 'Waiting for approval',
  CLOSED: 'Closed',
  PULLED_BACK: 'Brought back',
  CANCELLED: 'Cancelled',
};
