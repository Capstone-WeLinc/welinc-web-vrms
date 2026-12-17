import { describe, expect, it } from 'vitest';
import type { ReferralRow } from '../../../lib/api/referralsApi';
import {
  appendReferrals,
  REFERRAL_LATE_HOURS,
  referralFinding,
  referralGarage,
  referralReceived,
  referralSeverity,
  referralTruckModel,
  referralWaiting,
} from './referralRow';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-12T02:00:00Z'); // Dec 12 10:00 in Manila

function row(patch: Partial<ReferralRow> = {}): ReferralRow {
  return {
    id: 'r1',
    receivedAt: '2026-12-11T02:25:00Z',
    vehiclePlate: 'NCV 3390',
    workOrderNumber: 'WO-1',
    findingsCount: 3,
    status: 'WAITING',
    repairTicket: null,
    vehicle: { make: 'Isuzu', model: 'Elf NKR' },
    firstFinding: 'Brake pads worn',
    topSeverity: 'HIGH',
    garage: { id: 'g1', name: 'Marikina' },
    ...patch,
  };
}

// covers: ticket list QA (Dec 2026), Referrals proposal (b) 2 and 4: the triage row
describe('the referral triage row', () => {
  it('names the truck by make and model beside the plate', () => {
    expect(referralTruckModel(row())).toBe('Isuzu Elf NKR');
    expect(referralTruckModel(row({ vehicle: { make: 'Isuzu', model: 'Isuzu Forward FRR' } }))).toBe('Isuzu Forward FRR');
    expect(referralTruckModel(row({ vehicle: { make: null, model: 'Elf NKR' } }))).toBe('Elf NKR');
    expect(referralTruckModel(row({ vehicle: { make: null, model: '  ' } }))).toBeNull();
    expect(referralTruckModel(row({ vehicle: undefined }))).toBeNull();
  });

  it('shows the first finding and how many more', () => {
    expect(referralFinding(row())).toEqual({ text: 'Brake pads worn', more: '+2 more findings' });
    expect(referralFinding(row({ findingsCount: 2 })).more).toBe('+1 more finding');
    expect(referralFinding(row({ findingsCount: 1 }))).toEqual({ text: 'Brake pads worn', more: '1 finding' });
  });

  it('falls back to the findings count when the server sends no first finding', () => {
    expect(referralFinding(row({ firstFinding: undefined }))).toEqual({ text: null, more: '3 findings' });
    expect(referralFinding(row({ firstFinding: null, findingsCount: 1 }))).toEqual({ text: null, more: '1 finding' });
    expect(referralFinding(row({ firstFinding: null, findingsCount: 0 }))).toEqual({ text: null, more: null });
  });

  it('shows the highest severity in sentence case: Critical red, High gold, the rest neutral', () => {
    expect(referralSeverity(row({ topSeverity: 'CRITICAL' }))).toEqual({ label: 'Critical', tone: 'critical' });
    expect(referralSeverity(row({ topSeverity: 'high' }))).toEqual({ label: 'High', tone: 'high' });
    expect(referralSeverity(row({ topSeverity: 'LOW' }))).toEqual({ label: 'Low', tone: 'neutral' });
    expect(referralSeverity(row({ topSeverity: 'NEEDS_PARTS' }))).toEqual({ label: 'Needs parts', tone: 'neutral' });
    // VMMS sends no severity yet: no pill
    expect(referralSeverity(row({ topSeverity: null }))).toBeNull();
    expect(referralSeverity(row({ topSeverity: undefined }))).toBeNull();
  });

  it('names the garage, or nothing', () => {
    expect(referralGarage(row())).toBe('Marikina');
    expect(referralGarage(row({ garage: null }))).toBeNull();
    expect(referralGarage(row({ garage: undefined }))).toBeNull();
  });

  it('says how long a waiting referral has waited, in hours up to two days', () => {
    expect(referralWaiting(row({ receivedAt: new Date(NOW - 5 * 60_000).toISOString() }), NOW)).toEqual({ text: 'Waiting 5 min', late: false });
    expect(referralWaiting(row({ receivedAt: new Date(NOW - 3.5 * HOUR).toISOString() }), NOW)).toEqual({ text: 'Waiting 3 h', late: false });
    expect(referralWaiting(row({ receivedAt: new Date(NOW - 26 * HOUR).toISOString() }), NOW)).toEqual({ text: 'Waiting 26 h', late: true });
    expect(referralWaiting(row({ receivedAt: new Date(NOW - 50 * HOUR).toISOString() }), NOW)).toEqual({ text: 'Waiting 2 d', late: true });
  });

  it(`turns red at ${REFERRAL_LATE_HOURS} hours, not before`, () => {
    const at = (hours: number) => referralWaiting(row({ receivedAt: new Date(NOW - hours * HOUR).toISOString() }), NOW)?.late;
    expect(at(REFERRAL_LATE_HOURS - 0.1)).toBe(false);
    expect(at(REFERRAL_LATE_HOURS)).toBe(true);
  });

  it('shows no wait once a referral is answered, or with a bad time', () => {
    expect(referralWaiting(row({ status: 'OPENED_TICKET' }), NOW)).toBeNull();
    expect(referralWaiting(row({ receivedAt: 'nope' }), NOW)).toBeNull();
    // A clock a little behind the server never reads as a negative wait
    expect(referralWaiting(row({ receivedAt: new Date(NOW + 60_000).toISOString() }), NOW)?.text).toBe('Waiting 0 min');
  });

  it('dates the row per design.md: Nov 30 over 10:25 in Manila, the year outside this one', () => {
    expect(referralReceived(row(), new Date(NOW))).toEqual({ date: 'Dec 11', time: '10:25' });
    expect(referralReceived(row({ receivedAt: '2025-11-30T02:25:00Z' }), new Date(NOW))).toEqual({ date: 'Nov 30, 2025', time: '10:25' });
  });
});

// covers: Referrals proposal (b) 3, Load more on the cursor
describe('appendReferrals', () => {
  it('adds the next page after the rows shown, without repeating one', () => {
    const shown = [row({ id: 'a' }), row({ id: 'b' })];
    expect(appendReferrals(shown, [row({ id: 'b' }), row({ id: 'c' })]).map((r) => r.id)).toEqual(['a', 'b', 'c']);
  });
});
