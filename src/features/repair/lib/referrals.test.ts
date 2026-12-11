import { describe, expect, it } from 'vitest';
import { legacyReferralsLink, readReferralsSearch, referralsSearch, REFERRALS_PATH } from './referrals';

// covers: Referrals proposal (b) 1 and 6: its own page, its own address
describe('the Referrals from VMMS address', () => {
  it('reads the status and the open referral, Waiting by default', () => {
    expect(readReferralsSearch(new URLSearchParams(''))).toEqual({ status: 'WAITING', referralId: null });
    expect(readReferralsSearch(new URLSearchParams('status=REJECTED&referral=r1'))).toEqual({ status: 'REJECTED', referralId: 'r1' });
    expect(readReferralsSearch(new URLSearchParams('status=junk'))).toEqual({ status: 'WAITING', referralId: null });
  });

  it('writes only what differs from the default, never a `view`', () => {
    expect(referralsSearch({ status: 'WAITING', referralId: null }).toString()).toBe('');
    expect(referralsSearch({ status: 'OPENED_TICKET', referralId: 'r1' }).toString()).toBe('status=OPENED_TICKET&referral=r1');
  });

  it('sends an old Referrals tab link to the new page, keeping the status and the referral', () => {
    expect(REFERRALS_PATH).toBe('/repairs/referrals');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals'))).toBe('/repairs/referrals');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals&referral=r9'))).toBe('/repairs/referrals?referral=r9');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals&referralStatus=REJECTED'))).toBe('/repairs/referrals?status=REJECTED');
    expect(legacyReferralsLink(new URLSearchParams('view=open'))).toBeNull();
  });
});
