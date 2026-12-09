import { describe, expect, it } from 'vitest';
import { NUMBER_KEYS } from '@/lib/api/analyticsApi';
import {
  FIXTURE_MIN_REPAIRS,
  getFixtureAiOutcomes,
  getFixtureChoices,
  getFixtureNumberDetail,
  getFixtureNumbers,
} from './fixture';

describe('analytics fixture consistency', () => {
  const now = new Date('2026-12-08T10:00:00+08:00');

  it('agrees across /numbers and /numbers/:key for all seven metrics', () => {
    const list = getFixtureNumbers({}, {}, now);
    expect(list.numbers.map((n) => n.key)).toEqual([...NUMBER_KEYS]);
    expect(list.minRepairs).toBe(FIXTURE_MIN_REPAIRS);

    for (const summary of list.numbers) {
      const detail = getFixtureNumberDetail(summary.key, {}, {}, now);
      expect(detail.period).toEqual(list.period);
      expect(detail.value).toBe(summary.value);
      expect(detail.sample).toBe(summary.sample);
      expect(detail.previous).toBe(summary.previous);
      expect(detail.previousSample).toBe(summary.previousSample);
      expect(detail.series.map((s) => s.value)).toEqual(summary.trend);
    }
  });

  it('includes at least one Too few repairs garage, issue type, and chart point on rates and averages', () => {
    const days = getFixtureNumberDetail('days', {}, {}, now);
    const sparseGarage = days.garages.find((g) => g.value === null);
    const sparseType = days.issueTypes.find((c) => c.value === null);
    const sparsePoint = days.series.find((p) => p.value === null);

    expect(sparseGarage).toBeDefined();
    expect(sparseGarage!.sample).toBeGreaterThan(0);
    expect(sparseGarage!.sample).toBeLessThan(days.minRepairs);
    expect(days.garages[days.garages.length - 1].value).toBeNull();

    expect(sparseType).toBeDefined();
    expect(sparseType!.sample).toBeGreaterThan(0);
    expect(sparseType!.sample).toBeLessThan(days.minRepairs);
    expect(days.issueTypes[days.issueTypes.length - 1].value).toBeNull();

    expect(sparsePoint).toBeDefined();
    expect(sparsePoint!.sample).toBeGreaterThan(0);
    expect(sparsePoint!.sample).toBeLessThan(days.minRepairs);

    // Totals still show their figure on those exact same slices (AC-7)
    const closed = getFixtureNumberDetail('closed', {}, {}, now);
    expect(closed.garages.every((g) => g.value !== null)).toBe(true);
    expect(closed.issueTypes.every((c) => c.value !== null)).toBe(true);
    expect(closed.series.every((p) => p.value !== null)).toBe(true);
  });

  it('matches /vrms/ai/outcomes when unfiltered and respects cost and AI access flags', () => {
    const aiDetail = getFixtureNumberDetail('ai', {}, {}, now);
    const outcomes = getFixtureAiOutcomes(aiDetail.period, now);
    expect(Math.round(aiDetail.value!)).toBe(outcomes.headline.usedRate);
    expect(aiDetail.sample).toBe(outcomes.headline.shown);
    expect(aiDetail.guides).toEqual(outcomes.details.topFixes);

    const noCosts = getFixtureNumbers({}, { canViewCosts: false }, now);
    expect(noCosts.numbers.some((n) => n.key === 'spend')).toBe(false);

    const unsplitSpend = getFixtureNumberDetail(
      'spend',
      {},
      { canViewCosts: true, canViewOutsourceCosts: false },
      now,
    );
    expect(unsplitSpend.series.every((p) => p.parts === null)).toBe(true);

    const choices = getFixtureChoices();
    expect(choices.garages.length).toBeGreaterThanOrEqual(4);
    expect(choices.issueTypes.length).toBeGreaterThanOrEqual(7);
  });
});
