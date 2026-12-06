import { describe, expect, it } from 'vitest';
import type { EntryUsage } from '../../../lib/api/knowledgeApi';
import { funnelSteps, isUsableRange, monthBars, shortNumber } from './usageView';

const base = { suggested: 31, picked: 25, skipped: 6, followed: { count: 23, of: 25, share: 92 } } as EntryUsage;

describe('isUsableRange', () => {
  it('needs two real days in order', () => {
    expect(isUsableRange('2026-07-01', '2026-12-06')).toBe(true);
    expect(isUsableRange('2026-07-01', '2026-07-01')).toBe(true);
    expect(isUsableRange('2026-12-06', '2026-07-01')).toBe(false);
    expect(isUsableRange('', '2026-07-01')).toBe(false);
  });
});

describe('funnelSteps', () => {
  it('uses the server funnel', () => {
    const f = funnelSteps({ ...base, funnel: { suggested: 31, picked: 25, skipped: 6, followedToEnd: 23, stoppedEarly: 2, fixedFirstTime: 18, cameBack: 5 } });
    expect([f.followed, f.stoppedEarly, f.fixed, f.cameBack]).toEqual([23, 2, 18, 5]);
  });
  it('falls back without the funnel', () => {
    const f = funnelSteps(base);
    expect([f.followed, f.stoppedEarly, f.fixed, f.cameBack]).toEqual([23, 2, null, null]);
  });
});

describe('monthBars', () => {
  it('stacks came back on top, scaled to the busiest month', () => {
    const { bars } = monthBars([
      { month: '2026-09', uses: 4, fixedFirstTime: 3, cameBack: 1 },
      { month: '2026-10', uses: 2, fixedFirstTime: 2 },
    ]);
    expect(bars[0]).toMatchObject({ height: 100, backShare: 25, fixed: 3 });
    expect(bars[1]).toMatchObject({ height: 50, backShare: 0, cameBack: 0 });
  });
});

describe('shortNumber', () => {
  it('keeps the last part', () => expect(shortNumber('REP-20261003-4KQ7')).toBe('4KQ7'));
});
