import { createElement } from 'react';
import { AbilityProvider } from '@casl/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import { RepairProgressChart } from '@/features/dashboard/components/RepairProgressChart';
import { buildAbility } from '@/lib/permissions/keys';
import {
  getFixtureAiOutcomes,
  getFixtureChoices,
  getFixtureNumberDetail,
  getFixtureNumbers,
} from '../lib/fixture';
import { parseAnalyticsQuery } from '../lib/query';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { AiDetails, AiDetailsContent } from './AiDetails';
import { AnalyticsFilters } from './AnalyticsFilters';
import { NumberList } from './NumberList';
import { NumberPane } from './NumberPane';

const now = new Date('2026-12-08T10:00:00+08:00');

function renderInRouter(element: ReturnType<typeof createElement>): string {
  return renderToStaticMarkup(createElement(MemoryRouter, null, element));
}

describe('Analytics UI components', () => {
  it('renders NumberList in spec order with Comeback rate, word directions, and sparklines', () => {
    const response = getFixtureNumbers({}, {}, now);
    const html = renderInRouter(
      createElement(NumberList, {
        numbers: response.numbers,
        selectedKey: 'days',
        loading: false,
        error: '',
        onPick: () => {},
        onRetry: () => {},
      }),
    );

    expect(html).toContain('Repairs closed');
    expect(html).toContain('Average days in shop');
    expect(html).toContain('Finished on time');
    expect(html).toContain('Repair spend');
    expect(html).toContain('Comeback rate');
    expect(html).toContain('Fixed first time');
    expect(html).toContain('AI suggestions used');
    expect(html.toLowerCase()).not.toContain('repeat repair');
    expect(html.toLowerCase()).not.toContain('branch');
    expect(html).not.toContain('·');
    expect(html).toContain('aria-pressed="true"');
  });

  it('renders NumberList loading skeletons and independent error state without invented numbers', () => {
    const loadingHtml = renderInRouter(
      createElement(NumberList, {
        numbers: null,
        selectedKey: 'days',
        loading: true,
        error: '',
        skeletonCount: 6,
        onPick: () => {},
        onRetry: () => {},
      }),
    );
    expect(loadingHtml).toContain('aria-busy="true"');
    expect(loadingHtml).not.toContain('Average days in shop');

    const errorHtml = renderInRouter(
      createElement(NumberList, {
        numbers: null,
        selectedKey: 'days',
        loading: false,
        error: 'Gateway unavailable',
        onPick: () => {},
        onRetry: () => {},
      }),
    );
    expect(errorHtml).toContain('The numbers didn’t load');
    expect(errorHtml).toContain('Gateway unavailable');
    expect(errorHtml).toContain('Retry');
  });

  it('renders NumberPane trend chart, sr-only table, keyboard points, Too few repairs bars, plain plates, and drill link', () => {
    const detail = getFixtureNumberDetail('days', {}, {}, now);
    const html = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'days',
        detail,
        loading: false,
        error: '',
        closedRepairsCount: 194,
        garageId: null,
        categoryId: null,
        hasFilters: false,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );

    expect(html).toContain('Average days in shop');
    expect(html).toContain('Slowest in Sta. Rosa, and on transmission repairs.');
    expect(html).toContain('See these repairs');
    expect(html).toContain('/reports/completed-repairs?period=custom');
    expect(html).toContain('By garage');
    expect(html).toContain('By issue type');
    expect(html).toContain('Most days in the shop');
    expect(html).toContain('Too few repairs');
    expect(html).toContain('<table class="sr-only">');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('translate="no"');
    expect(html).not.toContain('·');
  });

  it('hides By garage when a garage filter is active and shows Too few repairs for a trend when under 2 drawable points', () => {
    // Calamba has only 3 repairs in the 6-month window (< minRepairs = 5)
    const detail = getFixtureNumberDetail('days', { garageId: 'garage-calamba' }, {}, now);
    const html = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'days',
        detail,
        loading: false,
        error: '',
        closedRepairsCount: 3,
        garageId: 'garage-calamba',
        categoryId: null,
        hasFilters: true,
        canViewReports: false,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );

    expect(html).not.toContain('>By garage<');
    expect(html).not.toContain('See these repairs');
    expect(html).toContain('Too few repairs for a trend');
  });

  it('renders stacked columns for Repairs closed and Repair spend, and hides split without ticket.outsource.costs', () => {
    const closedDetail = getFixtureNumberDetail('closed', {}, {}, now);
    const closedHtml = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'closed',
        detail: closedDetail,
        loading: false,
        error: '',
        closedRepairsCount: closedDetail.sample,
        garageId: null,
        categoryId: null,
        hasFilters: false,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );
    expect(closedHtml).toContain('In house');
    expect(closedHtml).toContain('Outside shop');

    const spendSplit = getFixtureNumberDetail('spend', {}, { canViewOutsourceCosts: true }, now);
    const spendSplitHtml = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'spend',
        detail: spendSplit,
        loading: false,
        error: '',
        closedRepairsCount: spendSplit.sample,
        garageId: null,
        categoryId: null,
        hasFilters: false,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );
    expect(spendSplitHtml).toContain('Parts');
    expect(spendSplitHtml).toContain('Labour');
    expect(spendSplitHtml).toContain('Outside shops');

    const spendPlain = getFixtureNumberDetail('spend', {}, { canViewOutsourceCosts: false }, now);
    const spendPlainHtml = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'spend',
        detail: spendPlain,
        loading: false,
        error: '',
        closedRepairsCount: spendPlain.sample,
        garageId: null,
        categoryId: null,
        hasFilters: false,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );
    expect(spendPlainHtml).not.toContain('Outside shops');
  });

  it('renders empty closed repairs message on repair panes while AI suggestions used keeps its own pane', () => {
    const emptyRange = { period: 'custom' as const, from: '2023-01-01', to: '2023-02-01' };
    const emptyDays = getFixtureNumberDetail('days', emptyRange, {}, now);
    const emptyHtml = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'days',
        detail: emptyDays,
        loading: false,
        error: '',
        closedRepairsCount: 0,
        garageId: null,
        categoryId: null,
        hasFilters: true,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );
    expect(emptyHtml).toContain('No repairs closed in these dates');
    expect(emptyHtml).toContain('Pick a longer period, or choose Reset.');

    const aiEmpty = getFixtureNumberDetail('ai', emptyRange, {}, now);
    const aiHtml = renderInRouter(
      createElement(NumberPane, {
        numberKey: 'ai',
        detail: aiEmpty,
        loading: false,
        error: '',
        closedRepairsCount: 0,
        garageId: null,
        categoryId: null,
        hasFilters: true,
        canViewReports: true,
        onSelectGarage: () => {},
        onResetFilters: () => {},
        onRetry: () => {},
      }),
    );
    expect(aiHtml).not.toContain('No repairs closed in these dates');
    expect(aiHtml).toContain('AI suggestions used');
    expect(aiHtml).toContain('Too few suggestions');
    expect(aiHtml).toContain('Most suggested guides');
    expect(aiHtml).toContain('Details');
    expect(aiHtml).not.toContain('See these repairs');
  });

  it('shows Reset only when a filter is off its default', () => {
    const choices = getFixtureChoices();
    const period = getFixtureNumbers({}, {}, now).period;

    const cleanHtml = renderInRouter(
      createElement(AnalyticsFilters, {
        query: parseAnalyticsQuery(new URLSearchParams()),
        periodRange: period,
        choices,
        onChange: () => {},
        onReset: () => {},
      }),
    );
    expect(cleanHtml).not.toContain('>Reset<');

    const filteredHtml = renderInRouter(
      createElement(AnalyticsFilters, {
        query: parseAnalyticsQuery(new URLSearchParams('garageId=garage-sta-rosa')),
        periodRange: period,
        choices,
        onChange: () => {},
        onReset: () => {},
      }),
    );
    expect(filteredHtml).toContain('>Reset<');
    expect(filteredHtml).toContain('Sta. Rosa');
  });

  it('renders AiDetails header label and AC-26 breakdown fields', () => {
    const period = { from: '2026-06-01', to: '2026-12-01' };
    const shellHtml = renderInRouter(createElement(AiDetails, { period }));
    expect(shellHtml).toContain('All garages and issue types');

    const outcomes = getFixtureAiOutcomes(period, now);
    const bodyHtml = renderInRouter(createElement(AiDetailsContent, { data: outcomes }));
    expect(bodyHtml).toContain('AI calls');
    expect(bodyHtml).toContain('Calls');
    expect(bodyHtml).toContain('Failures');
    expect(bodyHtml).toContain('Average time');
    expect(bodyHtml).toContain('Typing hints');
    expect(bodyHtml).toContain('Used and then came back');
    expect(bodyHtml).toContain('Too vague');
  });

  it('renders AnalyticsPage shell without tabs or Refresh button', () => {
    const ability = buildAbility(['analytics.view', 'ticket.costs.view', 'reports.view']);
    const html = renderToStaticMarkup(
      createElement(AbilityProvider, {
        value: ability,
        children: createElement(MemoryRouter, { initialEntries: ['/analytics'] }, createElement(AnalyticsPage)),
      }),
    );

    expect(html).toContain('>Analytics<');
    expect(html).toContain('compared with');
    expect(html).toContain('md:h-below-topbar');
    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain('Lists and exports moved to Reports');
  });

  it('uses status-*-fg tokens on RepairProgressChart (AC-20)', () => {
    const html = renderToStaticMarkup(
      createElement(
        TooltipProvider,
        null,
        createElement(RepairProgressChart, {
          counts: { ASSIGNED: 4, IN_PROGRESS: 8, FOR_VERIFICATION: 2, CLOSED: 15 },
        }),
      ),
    );
    expect(html).toContain('fill-status-pending-fg');
    expect(html).toContain('fill-status-in-progress-fg');
    expect(html).toContain('fill-status-for-verification-fg');
    expect(html).toContain('fill-status-completed-fg');
    expect(html).not.toContain('fill-chart-2');
  });
});
