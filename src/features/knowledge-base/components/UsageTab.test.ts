import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { EntryUsage } from '../../../lib/api/knowledgeApi';
import { Funnel, RepairsTable, TicketChanges, UsageBars } from './UsageTab';

const sampleTrend: EntryUsage['trend'] = [
  { start: '2026-11-07', month: '2026-11', uses: 4 },
  { start: '2026-11-08', month: '2026-11', uses: 2 },
];

const sampleRepairs: EntryUsage['repairs'] = {
  count: 1,
  rows: [{ ticketId: 't-1', number: 'REP-20261101-AAAA', plate: 'NCV 3390', make: 'Isuzu', model: 'Elf', garage: 'Main', closedAt: '2026-11-01T04:00:00Z' }],
};

describe('UsageTab funnel and highlight states', () => {
  it('renders Funnel without Showing line when range.from is null (All time)', () => {
    const usage = {
      period: 'all',
      uses: 10,
      suggested: 15,
      picked: 12,
      skipped: 3,
      skipShare: 20,
      followed: { count: 10, of: 12, share: 83 },
      notFollowed: [],
      flags: [],
      repairs: sampleRepairs,
      trendBucket: 'month',
      trend: sampleTrend,
      range: { from: null, to: null },
      funnel: { suggested: 15, picked: 12, skipped: 3, followedToEnd: 10, stoppedEarly: 2 },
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
        }),
      ),
    );
    expect(html).not.toContain('Showing ');
    expect(html).toContain('Followed to the end');
    expect(html).not.toContain('came back');
  });

  it('draws one bar per bucket with the use count', () => {
    const html = renderToStaticMarkup(createElement(UsageBars, { trend: sampleTrend, bucket: 'day' }));
    expect(html).toContain('Uses per day');
    expect(html).toContain('4 uses');
    expect(html).not.toContain('came back');
  });

  it('lists the repairs that used the guide, with no comeback note', () => {
    const html = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(RepairsTable, { repairs: sampleRepairs })));
    expect(html).toContain('Repairs that used it');
    expect(html).toContain('REP-20261101-AAAA');
    expect(html).toContain('NCV 3390');
    expect(html).not.toContain('came back');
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
