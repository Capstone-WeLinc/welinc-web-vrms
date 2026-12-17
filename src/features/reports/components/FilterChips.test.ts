import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PICKERLESS_FILTERS } from '../lib/reportView';
import { parseQuery } from '../lib/reportQuery';
import { FilterChips } from './FilterChips';

const query = parseQuery(new URLSearchParams('period=last_month&priority=HIGH&model=isuzu+forward+frr'));
const choices = (name: string) => (name === 'model' ? [{ value: 'isuzu forward frr', label: 'Isuzu Forward FRR' }] : [{ value: 'HIGH', label: 'High' }]);
const render = (only?: typeof PICKERLESS_FILTERS) => renderToStaticMarkup(createElement(FilterChips, { query, snapshot: false, choices, onChange: () => {}, only }));

// covers: spec 0051, AC-19
describe('FilterChips', () => {
  it('shows every active filter while the panel is hidden', () => {
    const html = render();
    expect(html).toContain('Truck model: Isuzu Forward FRR');
    expect(html).toContain('High');
  });

  it('shows only the filters the open panel has no picker for', () => {
    const html = render(PICKERLESS_FILTERS);
    expect(html).toContain('Remove Truck model: Isuzu Forward FRR');
    expect(html).not.toContain('High');
    expect(html.match(/<li/g)).toHaveLength(1);
  });
});
