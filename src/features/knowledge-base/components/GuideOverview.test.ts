import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { GuideSideCard } from './GuideOverview';

function makeEntry(overrides: Partial<KnowledgeEntryDetail> = {}): KnowledgeEntryDetail {
  return {
    id: 'entry-1',
    name: 'Front brake pad replacement',
    category: { id: 'cat-1', name: 'Brakes', isActive: true },
    component: null,
    status: 'ACTIVE',
    symptoms: 'Squealing noise',
    descriptionTemplate: null,
    suggestedPriority: 'MEDIUM',
    estimatedHours: 2,
    safetyNotes: null,
    steps: [{ position: 1, text: 'Inspect pads' }],
    parts: [{ id: 'p-1', position: 1, name: 'Brake pad set', quantity: 1, partNumber: 'BP-100', estimatedUnitCost: 2500 }],
    version: 3,
    appliesTo: { truckModels: [], trucks: [] },
    headline: {
      percent: 90,
      uses: 24,
      fixedFirstTime: 90,
      minUses: 5,
      period: '12m',
      label: 'Last 12 months',
    },
    stats: {
      seenCount: 24,
      lastSeenAt: null,
      typicalHours: 2,
      hoursSamples: 10,
      estimatedHours: 2,
      typicalDays: 1,
    },
    repeatVehicles: [{ plate: 'NCV 3390', count: 3, lastAt: '2026-11-20T08:00:00.000Z', make: 'Isuzu', model: 'Elf' }],
    recentTickets: [
      { id: 't-1', repairNumber: 'REP-20261125-0001', status: 'CLOSED', plate: 'NCV 3390', createdAt: '2026-11-25T08:00:00.000Z', make: 'Isuzu', model: 'Elf', garage: 'Main' },
    ],
    createdByEmail: 'editor@example.com',
    updatedByEmail: 'editor@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-25T08:00:00.000Z',
    ...overrides,
  };
}

describe('GuideSideCard', () => {
  it('shows Typical parts and Recent tickets without All count or Keeps coming back', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(GuideSideCard, { entry: makeEntry() })));
    expect(html).toContain('Typical parts');
    expect(html).toContain('Recent tickets');
    expect(html).not.toContain('All 24');
    expect(html).not.toContain('Keeps coming back');
  });
});
