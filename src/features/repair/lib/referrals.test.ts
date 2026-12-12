import { describe, expect, it } from 'vitest';
import { legacyReferralsLink, readReferralsSearch, referralsSearch, REFERRALS_PATH } from './referrals';

// covers: Referrals proposal (b) 1 and 6: its own page, its own address
describe('the Referrals address', () => {
  it('reads the status and the open referral, Waiting by default', () => {
    expect(readReferralsSearch(new URLSearchParams(''))).toEqual({ tab: 'WAITING', referralId: null });
    expect(readReferralsSearch(new URLSearchParams('status=REJECTED&referral=r1'))).toEqual({ tab: 'DECLINED', referralId: 'r1' });
    expect(readReferralsSearch(new URLSearchParams('status=junk'))).toEqual({ tab: 'WAITING', referralId: null });
  });

  it('opens both kinds of accepted referral on Accepted, from new and older links', () => {
    for (const status of ['ACCEPTED', 'OPENED_TICKET', 'ADDED_TO_TICKET']) {
      expect(readReferralsSearch(new URLSearchParams({ status })).tab).toBe('ACCEPTED');
    }
    expect(readReferralsSearch(new URLSearchParams('status=DECLINED')).tab).toBe('DECLINED');
  });

  it('writes only what differs from the default, never a `view`', () => {
    expect(referralsSearch({ tab: 'WAITING', referralId: null }).toString()).toBe('');
    expect(referralsSearch({ tab: 'ACCEPTED', referralId: 'r1' }).toString()).toBe('status=ACCEPTED&referral=r1');
  });

  it('sends an old Referrals tab link to the new page, keeping the status and the referral', () => {
    expect(REFERRALS_PATH).toBe('/repairs/referrals');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals'))).toBe('/repairs/referrals');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals&referral=r9'))).toBe('/repairs/referrals?referral=r9');
    expect(legacyReferralsLink(new URLSearchParams('view=referrals&referralStatus=REJECTED'))).toBe('/repairs/referrals?status=DECLINED');
    expect(legacyReferralsLink(new URLSearchParams('view=open'))).toBeNull();
  });
});
