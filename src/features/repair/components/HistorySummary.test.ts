import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HistorySummary } from './HistorySummary';

const summary = { finished: 12, closed: 9, cancelled: 3, spend: 5000 };
const render = (outcome: 'all' | 'CLOSED' | 'CANCELLED') =>
  renderToStaticMarkup(createElement(HistorySummary, { summary, showSpend: true, outcome, onOutcomeChange: () => {} }));

describe('HistorySummary', () => {
  it('makes Finished, Closed and Cancelled toggle buttons, Total spend stays a plain card', () => {
    const html = render('all');
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).toContain('Total spend');
    // Every button is named by its own card; none is Total spend
    expect([...html.matchAll(/<span class="sr-only">([^<,]+)/g)].map((m) => m[1])).toEqual(['Finished', 'Closed', 'Cancelled']);
  });

  it('shows the active outcome as pressed', () => {
    const pressed = (html: string) => [...html.matchAll(/aria-pressed="true"[^]*?<span class="sr-only">([^<,]+)/g)].map((m) => m[1]);
    expect(pressed(render('all'))).toEqual(['Finished']);
    expect(pressed(render('CLOSED'))).toEqual(['Closed']);
    expect(pressed(render('CANCELLED'))).toEqual(['Cancelled']);
    expect(render('CLOSED').match(/Showing/g)).toHaveLength(1);
    expect(render('CLOSED')).toContain('Click again to show all');
    expect(render('CLOSED')).toContain('border-primary');
  });

  it('keeps every card and its filter while the totals load or after they fail', () => {
    const without = (failed: boolean) =>
      renderToStaticMarkup(createElement(HistorySummary, { summary: null, failed, showSpend: true, outcome: 'CLOSED', onOutcomeChange: () => {} }));
    expect(without(false).match(/<button/g)).toHaveLength(3);
    expect(without(true).match(/<button/g)).toHaveLength(3);
    expect(without(true)).toContain('—');
  });
});
