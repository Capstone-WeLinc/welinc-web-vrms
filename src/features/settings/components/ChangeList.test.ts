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

  it('shows each field of an issue category edit on its own line, and a status change inline', () => {
    const edit: HistoryChange = {
      ...change,
      id: '2',
      kind: 'lookup',
      key: 'lookup.issue_category',
      label: 'Issue categories: Brakes',
      before: { name: 'Brakes' },
      after: { name: 'Brakes' },
      action: 'UPDATE',
      note: null,
      changes: [
        { field: 'fixHours', label: 'Fix time (hours)', before: '4', after: '8' },
        { field: 'description', label: 'Description', before: null, after: 'Pads and drums' },
      ],
    };
    const status: HistoryChange = {
      ...edit,
      id: '3',
      key: 'lookup.knowledge_component',
      label: 'Components: Air dryer in Brakes',
      action: 'DEACTIVATE',
      changes: [{ field: 'isActive', label: 'Status', before: 'Active', after: 'Inactive' }],
    };
    const html = renderToStaticMarkup(createElement(ChangeList, { changes: [edit, status] }));
    expect(html).toContain('Issue categories: Brakes (Changed)');
    expect(html).toContain('Fix time (hours):');
    expect(html).toContain('>4</span>');
    expect(html).toContain('>8</span>');
    expect(html).toContain('>None</span>');
    expect(html).toContain('Pads and drums');
    expect(html).toContain('Components: Air dryer in Brakes (Deactivated)');
    expect(html).toContain('>Inactive</span>');
    expect(html).not.toContain('>Before</span>');
  });
});
