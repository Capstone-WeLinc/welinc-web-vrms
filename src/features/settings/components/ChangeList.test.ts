import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { HistoryChange } from '../../../lib/api/settingsApi';
import { ChangeList } from './ChangeList';

describe('ChangeList', () => {
  const change: HistoryChange = {
    id: '1',
    kind: 'setting',
    key: 'module.ai',
    label: 'AI',
    roleLabel: null,
    before: true,
    after: false,
    action: 'SET',
    actor: { name: 'Sample Admin', email: null },
    note: 'Line one\nLine two',
    createdAt: '2026-12-11T02:25:00Z',
  };
  it('shows the change, who made it, and a long note behind a button', () => {
    const html = renderToStaticMarkup(createElement(ChangeList, { changes: [change], timeOnly: true }));
    expect(html).toContain('Sample Admin');
    expect(html).toContain('>10:25</time>');
    expect(html).toContain('Show more');
    expect(html).toContain('aria-expanded="false"');
  });
});
