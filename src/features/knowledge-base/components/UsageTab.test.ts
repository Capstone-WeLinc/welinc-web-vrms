import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { EntryUsage } from '../../../lib/api/knowledgeApi';
import { CameBackTable, Funnel, TicketChanges, UsageBars } from './UsageTab';

const sampleTrend: EntryUsage['trend'] = [
  { start: '2026-11-07', month: '2026-11', uses: 4, fixedFirstTime: 3, cameBack: 1 },
  { start: '2026-11-08', month: '2026-11', uses: 2, fixedFirstTime: 2, cameBack: 0 },
];

const sampleRepeats: EntryUsage['repeatRepairs'] = {
  count: 1,
  links: [
    {
      fromTicketId: 't-1',
      fromNumber: 'REP-20261101-AAAA',
      laterTicketId: 't-2',
      laterNumber: 'REP-20261110-BBBB',
      plate: 'NCV 3390',
      make: 'Isuzu',
      model: 'Elf',
      garage: 'Main',
      backAfterDays: 9,
    },
  ],
};

describe('UsageTab funnel and highlight states', () => {
  it('renders Funnel without Showing line when range.from is null (All time)', () => {
    const usage = {
      period: 'all',
      headline: 80,
      uses: 10,
      suggested: 15,
      picked: 12,
      skipped: 3,
      skipShare: 20,
      followed: { count: 10, of: 12, share: 83 },
      notFollowed: [],
      flags: [],
      repeatRepairs: sampleRepeats,
      returnedAtVerify: { count: 0, of: 10 },
      trendBucket: 'month',
      trend: sampleTrend,
      range: { from: null, to: null },
      funnel: { suggested: 15, picked: 12, skipped: 3, followedToEnd: 10, stoppedEarly: 2, fixedFirstTime: 8, cameBack: 2 },
      ticketChanges: [],
    } satisfies EntryUsage;

    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(Funnel, {
          usage,
          range: { period: 'all', from: '', to: '' },
          onRange: () => {},
          onHighlight: () => {},
        }),
      ),
    );
    expect(html).not.toContain('Showing ');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('2 came back');
  });

  it('dims came-back bar segments when fixed is highlighted', () => {
    const html = renderToStaticMarkup(createElement(UsageBars, { trend: sampleTrend, bucket: 'day', highlight: 'fixed' }));
    expect(html).toContain('Uses per day');
    expect(html).toContain('data-bar-part="fixed" class="transition-opacity duration-150 motion-reduce:transition-none bg-primary"');
    expect(html).toContain('data-bar-part="cameBack" class="transition-opacity duration-150 motion-reduce:transition-none bg-primary/15 opacity-40"');
  });

  it('dims fixed bar segments and highlights came-back rows when cameBack is highlighted', () => {
    const barsHtml = renderToStaticMarkup(createElement(UsageBars, { trend: sampleTrend, bucket: 'week', highlight: 'cameBack' }));
    expect(barsHtml).toContain('Uses per week');
    expect(barsHtml).toContain('data-bar-part="fixed" class="transition-opacity duration-150 motion-reduce:transition-none bg-primary/50 opacity-40"');
    expect(barsHtml).toContain('data-bar-part="cameBack" class="transition-opacity duration-150 motion-reduce:transition-none bg-primary/35"');

    const tableHtml = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(CameBackTable, { repeats: sampleRepeats, highlight: 'cameBack' })),
    );
    expect(tableHtml).toContain('bg-info-bg');

    const idleTableHtml = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(CameBackTable, { repeats: sampleRepeats, highlight: null })),
    );
    expect(idleTableHtml).not.toContain('bg-info-bg');
  });
});

describe('TicketChanges', () => {
  it('shows the heading, clearer row wording, step text, and Was line', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        null,
        createElement(TicketChanges, {
          entryId: 'entry-1',
          canDecide: false,
          onDecided: () => {},
          groups: [
            {
              entryId: 'entry-1',
              kind: 'REWORDED',
              textKey: 'torque-bolts',
              label: 'Torque caliper bolts to spec',
              was: 'Tighten caliper bolts',
              tickets: 3,
              lastAt: '2026-11-20T08:00:00.000Z',
              decided: false,
              inReview: false,
            },
            {
              entryId: 'entry-1',
              kind: 'ADDED',
              textKey: 'clean-pins',
              label: 'Clean slide pins before greasing',
              was: null,
              tickets: 1,
              lastAt: '2026-11-21T08:00:00.000Z',
              decided: false,
              inReview: false,
            },
          ],
        }),
      ),
    );
    expect(html).toContain('aria-label="Steps mechanics changed on tickets"');
    expect(html).toContain('Steps mechanics changed on tickets');
    expect(html).toContain('Reworded on 3 tickets');
    expect(html).toContain('Torque caliper bolts to spec');
    expect(html).toContain('Was: Tighten caliper bolts');
    expect(html).toContain('Added on 1 ticket');
    expect(html).toContain('Clean slide pins before greasing');
    expect(html).not.toContain('reworded a step:');
    expect(html).not.toContain('was: Tighten');
  });
});
