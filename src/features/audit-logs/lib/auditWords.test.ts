import { describe, expect, it } from 'vitest';
import { jumpFilters } from './auditQuery';
import { garageMeaning, summaryString } from './auditWords';

const text = (value: string) => ({ kind: 'text' as const, value });

describe('garageMeaning', () => {
  it('names what was added beside what was kept', () => {
    expect(garageMeaning('Nestor Pineda', text('Pulilan'), text('Pulilan, Marikina'))).toBe(
      'Nestor Pineda now handles Marikina tickets, as well as Pulilan. What they can do there comes from their role.',
    );
  });

  it('names what was removed, and says when none is left', () => {
    expect(garageMeaning('A', text('Pulilan, Marikina'), text('Marikina'))).toBe('A no longer handles Pulilan tickets.');
    expect(garageMeaning('A', text('Pulilan'), null)).toBe("A has no garage now, so no garage's tickets show for them.");
  });
});

describe('summaryString', () => {
  it('reads lead, before to after, and the rest', () => {
    const money = (value: string) => ({ kind: 'money' as const, value });
    expect(
      summaryString({ lead: 'Parts cost', tone: 'strong', before: money('3450.00'), after: money('4850.00'), more: 1 }),
    ).toBe('Parts cost: ₱3,450.00 to ₱4,850.00 +1 more');
  });
});

describe('jumpFilters', () => {
  it('shows the last 30 days, or from an older row’s day', () => {
    expect(jumpFilters('2026-11-30', '2026-12-08', 't1')).toMatchObject({ period: '30d', vehicleId: 't1' });
    expect(jumpFilters('2026-11-02', '2026-12-08', 't1')).toMatchObject({ period: 'custom', from: '2026-11-02', to: '2026-12-09' });
  });
});
