import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { ReferralDetail } from '../../../../lib/api/referralsApi';
import { ReferralActions } from './ReferralDialog';

const referral = (patch: Partial<ReferralDetail['vehicle']> = {}): ReferralDetail => ({
  id: 'r2',
  status: 'WAITING',
  receivedAt: '2026-12-12T00:00:00Z',
  workOrderNumber: 'WO-1041',
  odometerReading: 182340,
  findings: [{ checklistItemId: 'c1', label: 'Brake lining thin', note: null }],
  chiefMechanicRemarks: null,
  rejectionReason: null,
  decidedByName: null,
  decidedAt: null,
  repairTicket: null,
  vehicle: { id: 'v2', plateNumber: 'NBH 3927', model: 'Isuzu Elf NKR', isActive: true, garage: null, openTicket: null, ...patch },
});
const render = (r: ReferralDetail, canCreate = true) =>
  renderToStaticMarkup(createElement(MemoryRouter, null, createElement(ReferralActions, { referral: r, canCreate, onDecided: () => {} })));

// covers: Samuel's referrals feedback (Dec 2026), the referral opens in a popup; spec 0029 AC-8, AC-9
describe('ReferralActions (the popup footer)', () => {
  it('offers Open a ticket, to the prefilled form, and Decline, 44px on phones', () => {
    const html = render(referral());
    expect(html).toContain('href="/repairs/new?referral=r2"');
    expect(html).toContain('Open a ticket');
    expect(html).toContain('Decline');
    expect(html.match(/max-md:h-11/g)).toHaveLength(2);
  });

  it('offers Add to the open ticket and a link to it when the truck has one', () => {
    const html = render(referral({ openTicket: { id: 't9', repairNumber: 'REP-9', repairStatus: 'IN_PROGRESS', updatedAt: '2026-12-12T00:00:00Z' } }));
    expect(html.replace(/<!-- -->/g, '')).toContain('Add to REP-9');
    expect(html).toContain('href="/repairs/t9"');
    expect(html).not.toContain('/repairs/new');
  });

  it('says why a removed truck can’t get a ticket, and still offers Decline', () => {
    const html = render(referral({ isActive: false }));
    expect(html).toContain('This truck was removed in VMMMS.');
    expect(html).not.toContain('Open a ticket');
    expect(html).toContain('Decline');
  });

  it('says who can open the ticket when the viewer lacks ticket.create', () => {
    const html = render(referral(), false);
    expect(html).not.toContain('Open a ticket');
    expect(html).toContain('Only an admin can open the ticket for this referral.');
    expect(html).toContain('Decline');
  });
});
