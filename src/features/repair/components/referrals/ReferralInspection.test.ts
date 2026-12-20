import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ReferralInspectionData } from '../../../../lib/api/referralsApi';
import { ReferralInspection } from './ReferralInspection';

// covers: spec 0052 AC-15, AC-16 and AC-26 (what the referral and its ticket show)

const base: ReferralInspectionData = {
  id: 'r1',
  receivedAt: '2026-12-16T01:00:00Z',
  workOrderNumber: 'WO-1',
  odometerReading: 84210,
  findings: [{ checklistItemId: 'a1', label: 'Brake pads', note: 'Squeals' }],
  chiefMechanicRemarks: null,
};
const html = (referral: ReferralInspectionData, retry = true) =>
  renderToStaticMarkup(
    createElement(ReferralInspection, {
      referral,
      onRetryPhotos: retry ? () => Promise.resolve() : undefined,
      onLinkError: () => Promise.resolve(),
    }),
  ).replace(/<!-- -->/g, '');

describe('ReferralInspection', () => {
  it('shows a referral with nothing new as before: the findings only', () => {
    const out = html(base);
    expect(out).toContain('Brake pads');
    expect(out).toContain('Squeals');
    for (const word of ['<dl', 'Expected', 'photo', 'Retry', 'Fuel']) expect(out).not.toContain(word);
  });

  it('marks a reading out of range, and shows the target, the notes and the parts', () => {
    const out = html({
      ...base,
      details: { priority: 'HIGH', mechanicRemarks: 'Pulls to the left' },
      findings: [
        {
          ...base.findings[0],
          mechanicNote: 'Slide pin is dry',
          expectedResult: 'At least 3 mm',
          partsUsed: 'Brake fluid',
          quantity: '0.5 L',
          measurement: { label: 'Lining', unit: 'mm', value: 2, min: 3, max: 12, outOfRange: true },
        },
      ],
    });
    expect(out).toMatch(/bg-error-bg[^>]*>2 mm, below 3 mm/);
    for (const text of ['VMMMS priority', 'At least 3 mm', 'Slide pin is dry', 'Brake fluid, 0.5 L', 'Pulls to the left']) {
      expect(out).toContain(text);
    }
  });

  it('offers Retry for photos that were not copied, only to someone who can answer referrals', () => {
    const photos: ReferralInspectionData['photos'] = [
      { id: 'p1', checklistItemId: 'a1', fileName: 'a.jpg', state: 'FAILED', reason: 'x', removed: false, url: null, thumbnailUrl: null },
      { id: 'p2', checklistItemId: 'a1', fileName: 'b.jpg', state: 'COPIED', reason: null, removed: false, url: 'https://blob/b', thumbnailUrl: null },
      { id: 'p3', checklistItemId: 'a1', fileName: 'c.jpg', state: 'COPIED', reason: null, removed: true, url: null, thumbnailUrl: null },
    ];
    const out = html({ ...base, photos });
    expect(out).toContain('1 photo could not be copied from VMMMS');
    expect(out).toContain('Retry');
    expect(out).toContain('aria-label="Open photo 1 of 2, Brake pads"');
    expect(out).toContain('Removed on the ticket');
    expect(html({ ...base, photos }, false)).not.toContain('Retry');
  });
});
