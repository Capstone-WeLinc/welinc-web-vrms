import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { PermissionKey } from '../../lib/permissions/keys';
import { TooltipProvider } from '@/components/ui/tooltip';
import { SidebarNav } from './SidebarNav';
import { getNavSections, withCounts } from './navItems';

const CHIEF: PermissionKey[] = ['ticket.view', 'ticket.view_all', 'ticket.verify', 'knowledge.view', 'knowledge.edit', 'integration.respond'];
const sections = withCounts(
  getNavSections((key) => CHIEF.includes(key)),
  { open: 12, signoff: 3, mine: 0, knowledgeReview: 140, referrals: 0 },
);

const render = (url: string) =>
  renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [url] }, createElement(SidebarNav, { sections })));

// covers: spec 0027 AC-3, AC-5, AC-6, AC-14
describe('SidebarNav', () => {
  it('opens the group of the current sub page and marks only that sub page current', () => {
    const html = render('/knowledge-base/suggestions');

    expect(html).toContain('aria-expanded="true"');
    expect(html).toMatch(/aria-current="page"[^>]*>(<[^>]+>)*Suggestions/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  // List board r1, sidebar A
  it('shows Repair tickets as one link with the sign off count, then Referrals, then Repair history', () => {
    const html = render('/repairs?view=signoff');

    expect(html).not.toContain('Waiting for sign off<');
    expect(html).not.toContain('aria-label="Open Repair tickets"');
    expect(html).toMatch(/aria-current="page"[^>]*>(<[^>]+>)*Repair tickets/);
    expect(html).toMatch(/bg-destructive[^>]*>3</);
    expect(html).toContain('3 waiting for sign off');
    expect(html.indexOf('Repair tickets')).toBeLessThan(html.indexOf('>Referrals<'));
    expect(html.indexOf('>Referrals<')).toBeLessThan(html.indexOf('Repair history'));
    expect(html).not.toContain('0 referrals waiting');
  });

  it('marks Referrals current on its page, not Repair tickets', () => {
    const html = render('/repairs/referrals');

    expect(html).toMatch(/aria-current="page"[^>]*>(<[^>]+>)*Referrals</);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it('shows a red count on Referrals when some wait', () => {
    const withReferrals = withCounts(getNavSections((key) => CHIEF.includes(key)), { referrals: 4 });
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ['/dashboard'] }, createElement(SidebarNav, { sections: withReferrals })),
    );
    expect(html).toMatch(/bg-destructive[^>]*>4</);
    expect(html).toContain('4 referrals waiting');
  });

  it('collapsed, a plain link with a count shows a dot and keeps the spoken count', () => {
    const html = renderToStaticMarkup(
      createElement(
        TooltipProvider,
        null,
        createElement(MemoryRouter, { initialEntries: ['/dashboard'] }, createElement(SidebarNav, { sections, collapsed: true })),
      ),
    );
    expect(html).toContain('3 waiting for sign off');
    expect(html).toMatch(/size-2 rounded-full bg-destructive/);
  });

  it('labels the sections and leaves the first one unlabelled', () => {
    const html = render('/dashboard');

    expect(html).toContain('>Work</h2>');
    expect(html).toContain('>Insights</h2>');
    expect(html.match(/<h2/g)).toHaveLength(2);
  });

  it('shows the hot total on a closed parent', () => {
    // Knowledge base is closed on the dashboard: its 140 suggestions read 99+ on the parent.
    expect(render('/dashboard')).toMatch(/bg-destructive[^>]*>99\+</);
  });
});
