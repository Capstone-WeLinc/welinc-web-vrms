import { describe, expect, it } from 'vitest';
import {
  axisTicks,
  buildBuckets,
  buildDrillHref,
  buildPaneSentence,
  canStillComeBackNote,
  chooseBucket,
  describeChange,
  formatBreakdownValue,
  formatHeadlineValue,
  formatPeriodComparison,
  NUMBER_META,
  outcomesRange,
} from './numbers';

describe('numbers formatting, sentence, steps, and drill links', () => {
  it('uses Comeback rate and never repeat repair on screen', () => {
    expect(NUMBER_META.repeat.label).toBe('Comeback rate');
    expect(NUMBER_META.repeat.trucksHeading).toBe('Most comebacks');
  });

  it('formats headlines, breakdowns, and below-minimum copy per metric', () => {
    expect(formatHeadlineValue('closed', 1284)).toBe('1,284');
    expect(formatHeadlineValue('days', 2.04)).toBe('2.0');
    expect(formatHeadlineValue('ontime', 78.6)).toBe('79%');
    expect(formatHeadlineValue('repeat', 7.94)).toBe('7.9%');
    expect(formatHeadlineValue('first', 83.2)).toBe('83%');
    expect(formatHeadlineValue('ai', 67.8)).toBe('68%');
    expect(formatHeadlineValue('spend', 1_284_500)).toBe('₱1.28M');
    expect(formatBreakdownValue('spend', 7670)).toBe('₱7,670.00');

    expect(formatHeadlineValue('days', null)).toBe('Too few repairs');
    expect(formatHeadlineValue('ai', null)).toBe('Too few suggestions');
  });

  it('describes period changes using shown text and word directions', () => {
    expect(describeChange('days', { value: 2.0, previous: null, previousSample: 0 }).text).toBe(
      'No earlier data',
    );
    expect(describeChange('days', { value: 2.0, previous: null, previousSample: 3 }).text).toBe(
      'Too few repairs before',
    );
    expect(describeChange('ai', { value: 70, previous: null, previousSample: 2 }).text).toBe(
      'Too few suggestions before',
    );
    // Both round to 84% on screen -> Same as before
    expect(describeChange('first', { value: 84.2, previous: 83.8, previousSample: 40 }).text).toBe(
      'Same as before',
    );

    const faster = describeChange('days', { value: 2.0, previous: 2.4, previousSample: 50 });
    expect(faster.text).toBe('Down from 2.4');
    expect(faster.tone).toBe('good');

    const moreSpend = describeChange('spend', {
      value: 7_090_000,
      previous: 5_840_000,
      previousSample: 50,
    });
    expect(moreSpend.text).toBe('Up from ₱5.84M');
    expect(moreSpend.tone).toBe('neutral');
  });

  it('formats header period comparisons cleanly', () => {
    expect(
      formatPeriodComparison({
        from: '2026-06-01',
        to: '2026-12-01',
        previousFrom: '2025-12-01',
        previousTo: '2026-06-01',
      }),
    ).toBe('Jun to Nov 2026, compared with Dec to May');

    expect(
      formatPeriodComparison({
        from: '2025-12-01',
        to: '2026-12-01',
        previousFrom: '2024-12-01',
        previousTo: '2025-12-01',
      }),
    ).toBe('Dec 2025 to Nov 2026, compared with Dec 2024 to Nov 2025');
  });

  it('picks chart buckets and folds a trailing week piece shorter than 4 days into the week before', () => {
    expect(chooseBucket('days', '2026-11-01', '2026-11-15')).toBe('day');
    expect(chooseBucket('days', '2026-09-01', '2026-12-01')).toBe('week');
    // Rates switch to months as soon as the range touches 3 calendar months
    expect(chooseBucket('ontime', '2026-10-25', '2026-12-05')).toBe('month');
    expect(chooseBucket('days', '2026-06-01', '2026-12-01')).toBe('month');

    // 17 days: [1..8), [8..15), remaining 3 days (< 4) join week 2 -> [8..18)
    expect(buildBuckets('2026-11-01', '2026-11-18', 'week')).toEqual([
      { from: '2026-11-01', to: '2026-11-08' },
      { from: '2026-11-08', to: '2026-11-18' },
    ]);

    // 18 days: remaining 4 days stays its own step
    expect(buildBuckets('2026-11-01', '2026-11-19', 'week')).toEqual([
      { from: '2026-11-01', to: '2026-11-08' },
      { from: '2026-11-08', to: '2026-11-15' },
      { from: '2026-11-15', to: '2026-11-19' },
    ]);
  });

  it('builds the pane sentence and omits parts that are filtered, tied, or lack two figures', () => {
    const garages = [
      { id: 'g1', name: 'Sta. Rosa', value: 2.7, sample: 40, previous: 3.1, previousSample: 35 },
      { id: 'g2', name: 'Marikina', value: 1.8, sample: 38, previous: 2.0, previousSample: 30 },
      { id: 'g3', name: 'Calamba', value: null, sample: 3, previous: null, previousSample: 2 },
    ];
    const types = [
      { id: 'c1', name: 'Transmission', value: 3.9, sample: 20 },
      { id: 'c2', name: 'Engine', value: 2.5, sample: 30 },
    ];

    expect(
      buildPaneSentence('days', garages, types, { garageFiltered: false, categoryFiltered: false }),
    ).toBe('Slowest in Sta. Rosa, and on transmission repairs.');

    expect(
      buildPaneSentence('days', garages, types, { garageFiltered: true, categoryFiltered: false }),
    ).toBe('Slowest on transmission repairs.');

    // Tied top two shown values omit that half
    const tiedTypes = [
      { id: 'c1', name: 'Transmission', value: 2.51, sample: 20 },
      { id: 'c2', name: 'Engine', value: 2.49, sample: 30 },
    ];
    expect(
      buildPaneSentence('days', garages, tiedTypes, { garageFiltered: false, categoryFiltered: false }),
    ).toBe('Slowest in Sta. Rosa.');
  });

  it('adds the repeat window note on Fixed first time only when dates reach into repeatDays', () => {
    const now = new Date('2026-12-08T10:00:00+08:00');
    expect(canStillComeBackNote('first', '2026-12-01', 30, now)).toBe(
      'Repairs from the last 30 days can still come back.',
    );
    expect(canStillComeBackNote('first', '2026-10-01', 30, now)).toBeNull();
    expect(canStillComeBackNote('repeat', '2026-12-01', 30, now)).toBeNull();
  });

  it('builds drill links to Reports and subtracts 1 ms for /vrms/ai/outcomes', () => {
    const period = { from: '2026-06-01', to: '2026-12-01' };
    expect(buildDrillHref('days', period, { garageId: 'g1', categoryId: null })).toBe(
      '/reports/completed-repairs?period=custom&from=2026-06-01&to=2026-12-01&garageId=g1&sort=turnaroundDays&dir=desc',
    );
    expect(buildDrillHref('ontime', period, {})).toContain('dueResult=LATE');
    expect(buildDrillHref('repeat', period, {})).toContain('repeatRepair=yes');
    expect(buildDrillHref('first', period, {})).toContain('fixedFirstTime=no');
    expect(buildDrillHref('spend', period, {})).toBe(
      '/reports/repair-costs?period=custom&from=2026-06-01&to=2026-12-01&group=month',
    );
    expect(buildDrillHref('ai', period, {})).toBeNull();

    const aiRange = outcomesRange(period);
    expect(aiRange).toEqual({
      from: '2026-05-31T16:00:00.000Z',
      to: '2026-11-30T15:59:59.999Z',
    });
  });
});

describe('axisTicks', () => {
  it('uses round steps that cover the highest value', () => {
    expect(axisTicks('days', [1.9, 2.5])).toEqual([0, 1, 2, 3]);
    expect(axisTicks('days', [0.3])).toEqual([0, 0.5, 1]);
    expect(axisTicks('repeat', [8.2, 12.4])).toEqual([0, 5, 10, 15]);
    expect(axisTicks('ontime', [72, 90])).toEqual([50, 75, 100]);
    expect(axisTicks('first', [40, 90])).toEqual([0, 25, 50, 75, 100]);
  });
});
