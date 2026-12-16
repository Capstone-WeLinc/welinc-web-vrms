import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AboutPage } from './AboutPage';

// covers: spec 0054 AC-8 (the button: its name and state; the popover itself needs a browser)

describe('AboutPage', () => {
  it('renders a named icon button, closed, with an empty live region', () => {
    const html = renderToStaticMarkup(createElement(AboutPage, { id: 'history' }));
    expect(html).toContain('aria-label="About this page"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-live="polite"');
    expect(html).not.toContain('Repair history');
  });
});
