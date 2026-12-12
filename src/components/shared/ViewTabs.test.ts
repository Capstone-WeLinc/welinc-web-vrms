import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ViewTabs, type ViewTab } from './ViewTabs';

const render = (tabs: ViewTab[], value: string | null = 'a') =>
  renderToStaticMarkup(createElement(ViewTabs, { 'aria-label': 'Views', tabs, value, onChange: () => {} }));

// covers: Samuel's list feedback (Dec 2026), "make the tabs at the top better"
describe('ViewTabs', () => {
  it('is a labelled group of 44px buttons with the picked one pressed and underlined', () => {
    const html = render([
      { value: 'a', label: 'All open', count: 7 },
      { value: 'b', label: 'Sign off', count: 1, hot: true },
    ]);
    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Views"');
    expect(html.match(/h-11/g)).toHaveLength(2);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*font-semibold text-foreground after:opacity-100[^>]*>All open/);
    expect(html).not.toContain('bg-track');
  });

  it('makes only a hot count above 0 red; other counts are muted text', () => {
    const html = render([
      { value: 'a', label: 'All open', count: 7, hot: false },
      { value: 'b', label: 'Sign off', count: 2, hot: true },
      { value: 'c', label: 'Sent back', count: 0, hot: true },
    ]);
    expect(html.match(/bg-destructive/g)).toHaveLength(1);
    expect(html).toMatch(/bg-destructive[^>]*>2</);
    expect(html).toMatch(/text-muted-foreground[^>]*>7</);
  });

  it('hides a 0 but keeps what it says for a screen reader, and caps at 99+', () => {
    const html = render([
      { value: 'a', label: 'On hold', count: 0, countLabel: '0 on hold' },
      { value: 'b', label: 'All open', count: 140, countLabel: '140 open' },
    ]);
    expect(html).not.toMatch(/>0</);
    expect(html.replace(/<!-- -->/g, '')).toContain('0 on hold');
    expect(html).toContain('>99+<');
  });

  it('presses nothing with no view, and renders nothing with no tabs', () => {
    expect(render([{ value: 'a', label: 'A' }], null)).not.toContain('aria-pressed="true"');
    expect(render([])).toBe('');
  });
});
