import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { settingFixture } from '../../../test/settingFixture';
import { ModuleRow } from './ModulesSection';

const module = (key: string, label: string, value = true) => settingFixture({ key, label, value, default: true, kind: 'module', type: 'boolean', unit: null, description: 'What it does.' });

describe('ModuleRow', () => {
  const html = (value: boolean) => renderToStaticMarkup(createElement(ModuleRow, { module: module('module.ai', 'AI', value), needs: [module('module.knowledge', 'Knowledge base')], onFlip: () => undefined }));
  it('names its switch and says which module it needs', () => {
    expect(html(true)).toContain('role="switch"');
    expect(html(true)).toContain('aria-checked="true"');
    expect(html(true)).toContain('What it does. Needs Knowledge base.');
    expect(html(false)).toContain('>Off</span>');
  });
});
