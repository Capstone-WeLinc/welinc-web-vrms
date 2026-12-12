import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SaveMenu } from './SaveMenu';

const render = (saved: boolean, dirty: boolean) =>
  renderToStaticMarkup(createElement(SaveMenu, { saved, canEdit: true, dirty, saving: false, onSave: () => {}, onSaveChanges: () => {}, onDiscard: () => {} }));

describe('SaveMenu', () => {
  it('is a plain Save button on a ready made report', () => {
    expect(render(false, false)).toContain('>Save</');
  });

  it('offers only Save as new on a saved report with nothing changed', () => {
    const html = render(true, false);
    expect(html).toContain('Save as new');
    expect(html).not.toContain('aria-haspopup');
  });

  it('becomes a menu once a saved report has changes', () => {
    expect(render(true, true)).toContain('aria-haspopup');
  });
});
