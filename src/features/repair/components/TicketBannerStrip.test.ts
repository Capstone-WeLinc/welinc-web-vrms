import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ExpediteRequest, TransferRequest } from '../../../types';
import { ExpediteBanner } from './expedite/ExpediteBanner';
import { TransferBanner } from './transfer/TransferBanner';

const NOW = Date.parse('2026-12-07T04:00:00.000Z');

const expediteOne: ExpediteRequest = {
  id: 'exp-1',
  jobOrderNumber: 'JO-2026-0903',
  neededBy: '2026-12-07',
  reason: 'Scheduled delivery tomorrow morning',
  receivedAt: '2026-12-07T03:55:00.000Z',
  repairTicketId: 'rep-1',
  repairNumber: 'REP-20261207-0001',
  vehiclePlate: 'NCV 3390',
  ticketPriority: 'MEDIUM',
};

const expediteTwo: ExpediteRequest = {
  id: 'exp-2',
  jobOrderNumber: 'JO-2026-0904',
  neededBy: null,
  reason: 'Backup haul needed',
  receivedAt: '2026-12-07T03:50:00.000Z',
  repairTicketId: 'rep-1',
  repairNumber: 'REP-20261207-0001',
  vehiclePlate: 'NCV 3390',
  ticketPriority: 'MEDIUM',
};

const transfer: TransferRequest = {
  id: 'tr-1',
  status: 'PENDING',
  requester: { id: 'u-1', name: 'Mechanic A' },
  requestedByUserId: 'u-1',
  reason: { id: 'r-1', name: 'Overloaded schedule' },
  note: 'Two other trucks on the lift',
  suggestedMechanic: { id: 'u-2', name: 'Mechanic B' },
  createdAt: '2026-12-07T03:55:00.000Z',
  canDecide: true,
  canWithdraw: false,
};

describe('ExpediteBanner compact strip', () => {
  it('renders single expedite summary with job order in mono, neededBy, Details toggle and actions', () => {
    const html = renderToStaticMarkup(
      createElement(ExpediteBanner, {
        requests: [expediteOne],
        now: NOW,
        onAccept: () => {},
        onDecline: () => {},
      }),
    );
    expect(html).toContain('lg:hidden');
    expect(html).toContain('hidden rounded-lg border border-primary/20 bg-primary/5 text-body text-foreground lg:block');
    expect(html).toContain('BMS asks to speed up this repair:');
    expect(html).toContain('font-mono font-medium">JO-2026-0903</span>');
    expect(html).toContain(', needed by Dec 7');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls=');
    expect(html).toContain('>Details<');
    expect(html).toContain('>Accept<');
    expect(html).toContain('>Decline<');
  });

  it('omits needed by when date is null and hides actions when handlers are null', () => {
    const html = renderToStaticMarkup(
      createElement(ExpediteBanner, {
        requests: [expediteTwo],
        now: NOW,
        onAccept: null,
        onDecline: null,
      }),
    );
    expect(html).toContain('JO-2026-0904');
    expect(html).not.toContain('needed by');
    expect(html).not.toContain('>Accept<');
    expect(html).not.toContain('>Decline<');
  });

  it('shows count title only and no strip-level actions when multiple requests exist', () => {
    const html = renderToStaticMarkup(
      createElement(ExpediteBanner, {
        requests: [expediteOne, expediteTwo],
        now: NOW,
        onAccept: () => {},
        onDecline: () => {},
      }),
    );
    expect(html).toContain('BMS asks to speed up this repair for 2 Job Orders');
    // Inside the compact strip header (before the hidden details panel), only the Details button appears
    const stripHeader = html.split('hidden=""')[0].split('lg:block')[1];
    expect(stripHeader).toContain('>Details<');
    expect(stripHeader).not.toContain('>Accept<');
    expect(stripHeader).not.toContain('>Decline<');
  });
});

describe('TransferBanner compact strip', () => {
  it('renders requester and reason in the strip with Details and only non-null action buttons', () => {
    const html = renderToStaticMarkup(
      createElement(TransferBanner, {
        request: transfer,
        now: NOW,
        onApprove: () => {},
        onReject: () => {},
        onWithdraw: null,
      }),
    );
    expect(html).toContain('Transfer requested by Mechanic A:');
    expect(html).toContain('Overloaded schedule');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('>Details<');
    expect(html).toContain('>Approve<');
    expect(html).toContain('>Reject<');
    expect(html).not.toContain('>Withdraw<');
  });
});
