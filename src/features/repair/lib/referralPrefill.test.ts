import { describe, expect, it } from 'vitest';
import type { ReferralDetail } from '../../../lib/api/referralsApi';
import { findingDescription, referralBlocker, referralGarageId } from './referralPrefill';

// covers: spec 0029 AC-8 (what a VMMS referral fills in on the new ticket form)

const referral = (over: Partial<ReferralDetail> = {}): ReferralDetail => ({
  id: '6e1c2f40-0029-4a2b-9c1d-5f0e2a7b3c91',
  status: 'WAITING',
  receivedAt: '2026-11-27T01:00:00.000Z',
  workOrderNumber: 'WO-20261116-000026',
  odometerReading: 72000,
  findings: [
    { checklistItemId: 'brakes-front', label: 'Front brake pads', note: 'Worn to 2 mm' },
    { checklistItemId: '', label: 'Air dryer', note: null },
  ],
  chiefMechanicRemarks: 'Do not dispatch until brakes are done',
  rejectionReason: null,
  decidedByName: null,
  decidedAt: null,
  repairTicket: null,
  vehicle: {
    id: 'v1',
    plateNumber: 'CAK 9043',
    model: 'Elf',
    isActive: true,
    garage: { id: 'g1', name: 'Sta. Rosa' },
    openTicket: null,
  },
  ...over,
});

describe('findingDescription', () => {
  it('reads "label: note", or the label alone, cut to the 500 character description limit', () => {
    expect(findingDescription(referral().findings[0])).toBe('Front brake pads: Worn to 2 mm');
    expect(findingDescription(referral().findings[1])).toBe('Air dryer');
    expect(findingDescription({ checklistItemId: 'x', label: 'L', note: 'n'.repeat(900) })).toHaveLength(500);
  });
});

// covers: spec 0052 AC-18
describe('the reading and the garage of an inspection', () => {
  const measurement = { label: null, unit: 'mm', value: 2, min: 3, max: 12, outOfRange: true };

  it('adds the reading after the note, and keeps it when a long note is cut', () => {
    const finding = { checklistItemId: 'x', label: 'Brake pads', note: 'Worn', measurement };
    expect(findingDescription(finding)).toBe('Brake pads: Worn. Reading 2 mm, allowed 3 to 12 mm');
    const long = findingDescription({ ...finding, note: 'n'.repeat(900) });
    expect(long).toHaveLength(500);
    expect(long.endsWith('Reading 2 mm, allowed 3 to 12 mm')).toBe(true);
  });

  it('starts at the inspection’s garage when the person may use it, else the truck’s', () => {
    const inspected = referral({ details: { garage: { id: 'g2', name: 'Marikina' } } });
    expect(referralGarageId(inspected, [{ id: 'g1' }, { id: 'g2' }])).toBe('g2');
    expect(referralGarageId(inspected, [{ id: 'g1' }])).toBe('g1');
    expect(referralGarageId(referral(), [{ id: 'g1' }, { id: 'g2' }])).toBe('g1');
  });
});

describe('referralBlocker', () => {
  it('allows a waiting referral on an active truck with no open ticket', () => {
    expect(referralBlocker(referral())).toBeNull();
  });

  it('names the reason it can’t open a ticket', () => {
    expect(referralBlocker(referral({ status: 'REJECTED' }))).toBe('This referral was already handled.');
    expect(
      referralBlocker(
        referral({
          vehicle: { ...referral().vehicle, openTicket: { id: 't1', repairNumber: 'REP-1', repairStatus: 'OPEN', updatedAt: '2026-11-27T02:00:00.000Z' } },
        }),
      ),
    ).toContain('REP-1');
    expect(referralBlocker(referral({ vehicle: { ...referral().vehicle, isActive: false } }))).toBe(
      'This truck was removed in VMMMS.',
    );
  });
});
