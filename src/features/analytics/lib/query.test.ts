import { describe, expect, it } from 'vitest';
import {
  allowedNumberKeys,
  exclusiveToPickerTo,
  hasActiveFilters,
  manilaDay,
  manilaTodayIso,
  parseAnalyticsQuery,
  pickerToExclusiveTo,
  presetHintText,
  resetAnalyticsFilters,
  resolveAnalyticsPeriod,
  resolveNumberKey,
  toAnalyticsParams,
  validateCustomDates,
} from './query';

describe('query and Asia/Manila period rules', () => {
  const dec8Manila = new Date('2026-12-08T10:00:00+08:00');

  it('computes Manila day regardless of UTC date boundary', () => {
    // 2026-12-07 17:30 UTC is 2026-12-08 01:30 in Asia/Manila
    const justAfterMidnightManila = new Date('2026-12-07T17:30:00.000Z');
    expect(manilaDay(justAfterMidnightManila)).toEqual({ y: 2026, m: 11, d: 8 });
    expect(manilaTodayIso(justAfterMidnightManila)).toBe('2026-12-08');
  });

  it('defaults to Average days in shop and Last 6 months, falling back on unknown or forbidden keys', () => {
    const plain = parseAnalyticsQuery(new URLSearchParams());
    expect(plain.rawNumber).toBeNull();
    expect(plain.number).toBe('days');
    expect(plain.period).toBe('last_6_months');
    expect(hasActiveFilters(plain)).toBe(false);

    const unknown = parseAnalyticsQuery(new URLSearchParams('number=bogus'));
    expect(unknown.rawNumber).toBe('bogus');
    expect(unknown.number).toBe('days');

    const noCosts = allowedNumberKeys({ canViewCosts: false, aiOn: true });
    expect(noCosts).not.toContain('spend');
    expect(resolveNumberKey('spend', noCosts)).toBe('days');

    const noAi = allowedNumberKeys({ canViewCosts: true, aiOn: false });
    expect(noAi).not.toContain('ai');
    expect(resolveNumberKey('ai', noAi)).toBe('days');
  });

  it('round-trips address parameters and keeps defaults out of the URL', () => {
    const clean = toAnalyticsParams(
      { period: 'last_6_months', from: '', to: '', garageId: null, categoryId: null, model: null },
      { number: 'days' },
    );
    expect(clean.toString()).toBe('');

    const phoneTapDefault = toAnalyticsParams(
      { period: 'last_6_months', from: '', to: '', garageId: null, categoryId: null, model: null },
      { number: 'days', keepDefaultNumber: true },
    );
    expect(phoneTapDefault.toString()).toBe('number=days');

    const filtered = toAnalyticsParams(
      {
        period: 'custom',
        from: '2026-10-01',
        to: '2026-11-01',
        garageId: 'garage-sta-rosa',
        categoryId: 'cat-brakes',
        model: 'isuzu forward frr',
      },
      { number: 'repeat' },
    );
    const parsed = parseAnalyticsQuery(filtered);
    expect(parsed).toEqual({
      rawNumber: 'repeat',
      number: 'repeat',
      period: 'custom',
      from: '2026-10-01',
      to: '2026-11-01',
      garageId: 'garage-sta-rosa',
      categoryId: 'cat-brakes',
      model: 'isuzu forward frr',
    });
    expect(hasActiveFilters(parsed)).toBe(true);

    const reset = resetAnalyticsFilters(parsed);
    expect(reset.number).toBe('repeat');
    expect(hasActiveFilters(reset)).toBe(false);
  });

  it('converts between inclusive picker end day and exclusive address end day', () => {
    expect(pickerToExclusiveTo('2026-11-30')).toBe('2026-12-01');
    expect(exclusiveToPickerTo('2026-12-01')).toBe('2026-11-30');
  });

  it('resolves month presets, January rollover, leap-day This year, and custom dates cut to today', () => {
    expect(resolveAnalyticsPeriod({ period: 'last_6_months' }, dec8Manila)).toEqual({
      from: '2026-06-01',
      to: '2026-12-01',
      previousFrom: '2025-12-01',
      previousTo: '2026-06-01',
    });

    // January: Last month is December of the previous year, compared with November
    const jan12Manila = new Date('2026-01-12T09:00:00+08:00');
    expect(resolveAnalyticsPeriod({ period: 'last_month' }, jan12Manila)).toEqual({
      from: '2025-12-01',
      to: '2026-01-01',
      previousFrom: '2025-11-01',
      previousTo: '2025-12-01',
    });

    // Leap day Feb 29, 2028: This year compares Jan 1..Feb 29, 2028 with Jan 1..Feb 28, 2027
    const leapDay = new Date('2028-02-29T15:00:00+08:00');
    expect(resolveAnalyticsPeriod({ period: 'this_year' }, leapDay)).toEqual({
      from: '2028-01-01',
      to: '2028-03-01',
      previousFrom: '2027-01-01',
      previousTo: '2027-03-01',
    });

    // Custom range whose exclusive `to` reaches past today is cut to the end of today
    expect(
      resolveAnalyticsPeriod(
        { period: 'custom', from: '2026-12-01', to: '2026-12-25' },
        dec8Manila,
      ),
    ).toEqual({
      from: '2026-12-01',
      to: '2026-12-09',
      previousFrom: '2026-11-23',
      previousTo: '2026-12-01',
    });
  });

  it('validates custom dates and formats preset hints', () => {
    expect(validateCustomDates('', '2026-11-30', dec8Manila)).toBe('Pick both dates');
    expect(validateCustomDates('2026-12-09', '2026-12-10', dec8Manila)).toBe(
      'The start cannot be after today',
    );
    expect(validateCustomDates('2026-11-20', '2026-11-10', dec8Manila)).toBe(
      'The start must be on or before the end',
    );
    expect(validateCustomDates('2020-01-01', '2026-12-08', dec8Manila)).toBe(
      'A period holds at most 5 years',
    );
    expect(validateCustomDates('2026-11-01', '2026-12-08', dec8Manila)).toBeNull();

    expect(presetHintText('last_month', dec8Manila)).toBe('Nov');
    expect(presetHintText('last_6_months', dec8Manila)).toBe('Jun to Nov');
    expect(presetHintText('this_year', dec8Manila)).toBe('Jan 1 to Dec 8');
  });
});
