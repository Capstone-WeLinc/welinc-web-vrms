import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RepairViewSwitcher } from './RepairViewSwitcher';
import { repairViewTabs } from '../lib/repairViews';

const tabs = repairViewTabs({ seesAll: true, inRoster: false, verifies: true });
const render = (value: Parameters<typeof RepairViewSwitcher>[0]['value'], counts = { open: 5, signoff: 1, onhold: 0, atShop: 1 }) =>
  renderToStaticMarkup(createElement(RepairViewSwitcher, { tabs, value, counts, onChange: () => {} }));

// covers: list board r1, board 2 view switcher (sidebar A)
describe('RepairViewSwitcher', () => {
  it('shows the four views with their counts, the picked one pressed', () => {
    const html = render('signoff');

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Views"');
    for (const label of ['All open', 'Sign off', 'On hold', 'Outsourced']) expect(html).toContain(`>${label}<`);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-pressed="true"[^>]*>Sign off/);
    expect(html).toContain('5 open');
    expect(html).toContain('0 on hold');
  });

  it('makes a hot count red and leaves the others muted', () => {
    const html = render('open');

    expect(html).toMatch(/bg-destructive[^>]*>1</);
    expect(html).toMatch(/text-muted-foreground[^>]*>5</);
  });

  it('presses nothing when a status filter replaced the view, and shows no count the server left out', () => {
    const html = render(null, { open: 5 } as never);

    expect(html).not.toContain('aria-pressed="true"');
    expect(html).not.toContain('waiting for sign off');
  });
});
