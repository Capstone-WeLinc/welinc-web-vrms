import { describe, expect, it } from 'vitest';
import type { EntryUsage } from '../../../lib/api/knowledgeApi';
import {
  barLabelStep,
  formatBarLabel,
  formatBarTooltipDate,
  funnelSteps,
  isUsableRange,
  monthBars,
  shortNumber,
  ticketChangeHeading,
  trendHeading,
  USAGE_PERIODS,
} from './usageView';

const base = { suggested: 31, picked: 25, skipped: 6, followed: { count: 23, of: 25, share: 92 } } as EntryUsage;

describe('USAGE_PERIODS', () => {
  it('places All time right before Custom range', () => {
    expect(USAGE_PERIODS.map((p) => p.value)).toEqual(['30d', '3m', '12m', 'ytd', 'all', 'custom']);
    expect(USAGE_PERIODS.find((p) => p.value === 'all')?.label).toBe('All time');
  });
});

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

describe('trendHeading', () => {
  it('names the bucket', () => {
    expect(trendHeading('day')).toBe('Uses per day');
    expect(trendHeading('week')).toBe('Uses per week');
    expect(trendHeading('month')).toBe('Uses per month');
  });
});

describe('bar labels per bucket', () => {
  it('formats day, week and month axis labels', () => {
    expect(formatBarLabel('2026-11-07', 'day', false)).toBe('Nov 7');
    expect(formatBarLabel('2026-11-09', 'week', false)).toBe('Nov 9');
    expect(formatBarLabel('2026-11-01', 'month', false)).toBe('Nov');
    expect(formatBarLabel('2025-11-01', 'month', true)).toBe('Nov 2025');
  });

  it('formats full tooltip dates per bucket', () => {
    expect(formatBarTooltipDate('2026-11-07', 'day')).toBe('Nov 7, 2026');
    expect(formatBarTooltipDate('2026-11-09', 'week')).toBe('Week of Nov 9, 2026');
    expect(formatBarTooltipDate('2026-11-01', 'month')).toBe('November 2026');
  });

  it('thins labels on dense ranges so labels do not overlap', () => {
    expect(barLabelStep(12, false)).toBe(1);
    expect(barLabelStep(30, false)).toBe(5);
    expect(barLabelStep(12, true)).toBe(2);
  });
});

describe('monthBars', () => {
  it('stacks came back on top, scaled to the busiest bar, and marks multi-year months', () => {
    const { bars } = monthBars(
      [
        { start: '2025-12-01', month: '2025-12', uses: 4, fixedFirstTime: 3, cameBack: 1 },
        { start: '2026-01-01', month: '2026-01', uses: 2, fixedFirstTime: 2 },
      ],
      'month',
    );
    expect(bars[0]).toMatchObject({ height: 100, backShare: 25, fixed: 3, label: 'Dec 2025', showLabel: true });
    expect(bars[1]).toMatchObject({ height: 50, backShare: 0, cameBack: 0, label: 'Jan 2026', showLabel: true });
  });

  it('hides intermediate labels for 30 daily bars', () => {
    const days = Array.from({ length: 30 }, (_, i) => {
      const day = String(i + 1).padStart(2, '0');
      return { start: `2026-11-${day}`, month: '2026-11', uses: i % 3, fixedFirstTime: i % 3 };
    });
    const { bars } = monthBars(days, 'day');
    expect(bars.filter((b) => b.showLabel)).toHaveLength(6);
    expect(bars[0].label).toBe('Nov 1');
    expect(bars[1].showLabel).toBe(false);
    expect(bars[1].tooltipDate).toBe('Nov 2, 2026');
  });
});

describe('ticketChangeHeading', () => {
  it('uses singular and plural ticket wording', () => {
    expect(ticketChangeHeading('REWORDED', 3)).toBe('Reworded on 3 tickets');
    expect(ticketChangeHeading('ADDED', 3)).toBe('Added on 3 tickets');
    expect(ticketChangeHeading('REWORDED', 1)).toBe('Reworded on 1 ticket');
    expect(ticketChangeHeading('ADDED', 1)).toBe('Added on 1 ticket');
  });
});

describe('shortNumber', () => {
  it('keeps the last part', () => expect(shortNumber('REP-20261003-4KQ7')).toBe('4KQ7'));
});
