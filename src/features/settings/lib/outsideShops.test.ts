import { describe, expect, it } from 'vitest';
import { contactText, daysText, NO_RETURNS, onTimeText } from './outsideShops';

// Spec 0038, 0001 AC-10 and AC-11: the Outside shops section's wording.

describe('outside shop numbers', () => {
  it('reads days against the promise, or no returns yet', () => {
    expect(daysText({ avgDaysAtShop: 4, avgDaysPromised: 4 })).toBe('4.0 days (4.0 promised)');
    expect(daysText({ avgDaysAtShop: null, avgDaysPromised: null })).toBe(NO_RETURNS);
    expect(onTimeText(0.5)).toBe('50%');
    expect(onTimeText(null)).toBe(NO_RETURNS);
  });

  it('shows VMMS contact details, or says VMMS has none yet', () => {
    expect(contactText(null)).toBe('Contact details not in VMMS yet');
    expect(contactText({ contactPerson: 'Ana Cruz', phone: null, address: 'San Fernando' })).toBe('Ana Cruz, San Fernando');
  });
});
