import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { AnalyticsNumberDetail } from '@/lib/api/analyticsApi';
import { getFixtureNumberDetail } from '../lib/fixture';
import { keepOnHandUse, lumpSumNote, neededAgainText, waitedText } from '../lib/parts';
import { NumberPane } from './NumberPane';

// Spec 0051, AC-22 to AC-30: the Parts replaced pane.

const now = new Date('2026-12-08T10:00:00+08:00');
const part = { key: 'p:1', name: 'Clutch disc', listed: true, units: 12, repairs: 9, neededAgain: 2, neededAgainShare: (2 / 9) * 100 };

function pane(over: Partial<AnalyticsNumberDetail> = {}, props: { garageId?: string; model?: string; closed?: number } = {}) {
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(NumberPane, {
        numberKey: 'replaced',
        detail: { ...getFixtureNumberDetail('replaced', {}, {}, now), ...over },
        loading: false,
        error: '',
        closedRepairsCount: props.closed ?? 194,
        garageId: props.garageId ?? null,
        categoryId: null,
        model: props.model ?? null,
        hasFilters: false,
        canViewReports: true,
        onSelectGarage: () => {},
        onSelectModel: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    ),
  );
}

describe('the Parts replaced pane', () => {
  it('shows the headline, garages, models, parts and Keep on hand in order, with no peso figure', () => {
    const html = pane({ value: 412, sample: 96, topParts: [part, { ...part, key: 't:x', name: 'Horn', listed: false, repairs: 3, neededAgainShare: null }] });
    const order = ['412 on 96 repairs', 'By garage', 'By truck model', 'Most replaced parts', 'Keep on hand'].map((t) => html.indexOf(t));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).not.toContain('By issue type');
    expect(html).not.toContain(' 0 of ');
    expect(html).not.toContain('₱');
    expect(html).toContain('2 of 9');
    expect(html).toContain('22%');
    // Too few repairs for a share: the count alone
    expect(html).toMatch(/2 of 3<\/td>/);
    expect(html).toContain('Not in the parts list');
    expect(html).toContain('Last 90 days, whatever the dates above');
    expect(html).toContain('VRMS doesn’t count what’s on the shelf.');
  });

  it('drops the list of what is picked, and the models on Keep on hand with it', () => {
    const keepOnHand = [{ key: 'p:1', name: 'Clutch disc', listed: true, units: 6, repairs: 5, perMonth: 2, models: ['Isuzu Giga'], holds: 1, heldDays: 8 }];
    expect(pane({ keepOnHand })).toContain('Used 6 times on 5 repairs: Isuzu Giga');
    const picked = pane({ keepOnHand }, { garageId: 'g', model: 'isuzu giga' });
    expect(picked).not.toContain('By garage');
    expect(picked).not.toContain('By truck model');
    expect(picked).not.toContain(': Isuzu Giga');
    expect(picked).toContain('Waited for it 1 time, 8 days');
    expect(picked).toContain('model=isuzu+giga');
  });

  it('keeps Keep on hand when no repair closed in the dates', () => {
    const html = pane({}, { closed: 0 });
    expect(html).toContain('No repairs closed in these dates');
    expect(html).toContain('Keep on hand');
    expect(pane({ keepOnHand: [] })).toContain('No part was used on more than one repair in the last 90 days.');
  });
});

describe('the Parts replaced words', () => {
  it('counts in singular and plural', () => {
    expect(lumpSumNote(0)).toBeNull();
    expect(lumpSumNote(1)).toBe('1 repair with parts as one lump sum isn’t counted.');
    expect(lumpSumNote(4)).toBe('4 repairs with parts as one lump sum aren’t counted.');
    expect(waitedText({ holds: 0, heldDays: 0 })).toBeNull();
    expect(neededAgainText(part)).toEqual({ count: '2 of 9', share: '22%' });
    expect(keepOnHandUse({ units: 6, repairs: 5, models: ['A', 'B', 'C', 'D', 'E'] }, false)).toBe('Used 6 times on 5 repairs: A, B, C and 2 more');
  });
});
