import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { didntComeBackHelp } from '../lib/guideHeadline';
import { GuideHeader } from './GuideHeader';

function makeEntry(overrides: Partial<KnowledgeEntryDetail> = {}): KnowledgeEntryDetail {
  return {
    id: 'entry-1',
    name: 'Front brake pad replacement',
    category: { id: 'cat-1', name: 'Brakes', isActive: true },
    component: { id: 'comp-1', name: 'Brake pads', isActive: true },
    status: 'ACTIVE',
    symptoms: 'Squealing noise when braking',
    descriptionTemplate: null,
    suggestedPriority: 'HIGH',
    estimatedHours: 2,
    safetyNotes: null,
    steps: [{ position: 1, text: 'Lift the axle' }],
    parts: [],
    version: 3,
    appliesTo: { truckModels: [], trucks: [] },
    stats: {
      seenCount: 10,
      lastSeenAt: null,
      typicalHours: 1.5,
      hoursSamples: 5,
      estimatedHours: 2,
      typicalDays: 1,
    },
    repeatVehicles: [],
    createdByEmail: 'editor@example.com',
    updatedByEmail: 'editor@example.com',
    publishedByName: 'Lead Editor',
    publishedAt: '2026-11-30T08:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-29T08:00:00.000Z',
    ...overrides,
  };
}

function renderHeader(entry: KnowledgeEntryDetail) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(GuideHeader, {
        entry,
        isEditor: false,
        canPublish: false,
        suggests: false,
        onSuggest: () => {},
        tab: 'overview',
        onTab: () => {},
        onChanged: () => {},
        onStale: () => {},
      }),
    ),
  );
}

describe('GuideHeader version line', () => {
  it('shows version and published date without the author name or email', () => {
    const html = renderHeader(makeEntry());
    expect(html).toContain('v3 · Nov 30, 2026');
    expect(html).not.toContain('published');
    expect(html).not.toContain('Lead Editor');
    expect(html).not.toContain('editor@example.com');
  });

  it('falls back to updatedAt when publishedAt is null', () => {
    const html = renderHeader(makeEntry({ version: 2, publishedAt: null, updatedAt: '2026-10-14T08:00:00.000Z' }));
    expect(html).toContain('v2 · Oct 14, 2026');
  });

  it('omits the Version field when version is null', () => {
    const html = renderHeader(makeEntry({ version: null }));
    expect(html).not.toContain('>Version<');
  });

  it('uses comeback window wording in didntComeBackHelp fallback', () => {
    expect(didntComeBackHelp()).toBe('The truck didn’t come back for the same issue within the comeback window.');
    expect(didntComeBackHelp(30)).toBe('The truck didn’t come back for the same issue within 30 days.');
  });
});
