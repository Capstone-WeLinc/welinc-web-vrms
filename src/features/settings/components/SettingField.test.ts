import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Setting } from '../../../lib/api/settingsApi';
import { settingFixture } from '../../../test/settingFixture';
import type { ThresholdEdit } from '../lib/thresholds';
import { DueTimesRow, SettingRow } from './SettingField';
import { UnsavedBar } from './UnsavedBar';

const row = (setting: Setting, edit?: ThresholdEdit, hideHelp = false) => renderToStaticMarkup(createElement(SettingRow, { setting, edit, hideHelp, onEdit: () => undefined }));

describe('SettingRow', () => {
  it('puts the unit in the field and the default and range in the caption', () => {
    const html = row(settingFixture());
    expect(html).toContain('>hours</span>');
    expect(html).toContain('Default 24');
    expect(html).toContain('1 to 168');
    expect(html).toContain('id="tickets.due_soon_hours"');
    expect(html).not.toContain('Changed');
  });

  it('starts with the example closed', () => {
    const html = row(settingFixture());
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('The full description from the server.');
  });

  it('marks a value off its default and offers the way back', () => {
    const html = row(settingFixture({ value: 36, isDefault: false }));
    expect(html).toContain('Changed');
    expect(html).toContain('Reset<span class="sr-only"> ');
    expect(html).toContain(' to 24</span>');
    expect(row(settingFixture({ value: 36, isDefault: false }), { kind: 'reset' })).not.toContain('Changed');
  });

  it('says what is wrong with a value', () => {
    const html = row(settingFixture(), { kind: 'value', text: '900' });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('Enter 1 to 168');
    // The error takes the caption's place, so the range is said once
    expect(html).not.toContain('Default 24');
  });

  it('shows a switch with its default, without the help its group already gives', () => {
    const toggle = settingFixture({ type: 'boolean', default: true, value: true, unit: null });
    expect(row(toggle)).toContain('role="switch"');
    expect(row(toggle, undefined, true)).not.toContain('How long before');
    expect(row(toggle, undefined, true)).toContain('Default on.');
  });
});

describe('DueTimesRow', () => {
  it('shows one named field per priority', () => {
    const settings = ['critical', 'high', 'medium', 'low'].map((name) => settingFixture({ key: `tickets.due_hours_${name}` }));
    const html = renderToStaticMarkup(createElement(DueTimesRow, { settings, edits: {}, onEdit: () => undefined }));
    expect(html.match(/<input/g)).toHaveLength(4);
    for (const name of ['Critical', 'High', 'Medium', 'Low']) expect(html).toContain(name);
  });
});

describe('UnsavedBar', () => {
  const bar = (count: number, invalid: boolean) =>
    renderToStaticMarkup(createElement(UnsavedBar, { count, invalid, summary: 'Due soon: 24 → 36 hours', note: '', saving: false, onNote: () => undefined, onDiscard: () => undefined, onSave: () => undefined }));

  it('counts the changes and keeps the note', () => {
    expect(bar(1, false)).toContain('1 unsaved change<');
    expect(bar(2, false)).toContain('2 unsaved changes<');
    expect(bar(1, false)).toContain('Note (optional)');
    expect(bar(1, false)).not.toContain('disabled=""');
  });

  it('blocks Save while a value is wrong', () => {
    expect(bar(1, true)).toContain('disabled=""');
  });
});
