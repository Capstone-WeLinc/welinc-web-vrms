import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RemovableChips } from './RemovableChips';

// covers: ticket list QA (Dec 2026), views proposal (c) 4: filters from a link as removable chips
describe('RemovableChips', () => {
  it('renders one labelled remove button per chip', () => {
    const html = renderToStaticMarkup(
      createElement(RemovableChips, {
        chips: [
          { id: 'stage', label: 'Waiting, late left out', onRemove: () => {} },
          { id: 'removed', label: 'Truck removed in VMMS', onRemove: () => {} },
        ],
      }),
    );

    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Remove filter: Waiting, late left out"');
    expect(html).toContain('Truck removed in VMMS');
  });

  it('renders nothing with no chips', () => {
    expect(renderToStaticMarkup(createElement(RemovableChips, { chips: [] }))).toBe('');
  });
});
