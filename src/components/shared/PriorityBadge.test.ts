import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PriorityBadge } from './PriorityBadge';

const html = (priority: string, standalone = false) => renderToStaticMarkup(createElement(PriorityBadge, { priority, standalone }));

describe('PriorityBadge', () => {
  it('draws only Critical as a pill', () => {
    expect(html('CRITICAL')).toContain('bg-destructive');
    for (const priority of ['HIGH', 'MEDIUM', 'LOW', 'SOMETHING_NEW']) expect(html(priority)).not.toContain('bg-');
  });

  it('names itself where nothing beside it does', () => {
    expect(html('HIGH')).toContain('>High<');
    expect(html('HIGH', true)).toContain('>High priority<');
  });
});
