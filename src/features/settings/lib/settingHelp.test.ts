import { describe, expect, it } from 'vitest';
import { SETTING_EXAMPLES } from './settingExamples';
import { detailsFor, helpFor, SHORT_HELP } from './settingHelp';

describe('setting help', () => {
  it('keeps each short line to one line', () => {
    for (const text of Object.values(SHORT_HELP)) expect(text.length).toBeLessThanOrEqual(80);
  });

  it('shows the short line and moves the full description into Example', () => {
    const setting = { key: 'tickets.due_soon_hours', description: 'The full description.' };
    expect(helpFor(setting)).toBe(SHORT_HELP[setting.key]);
    expect(detailsFor(setting)).toEqual(['The full description.', SETTING_EXAMPLES[setting.key]]);
  });

  it('falls back to the server description, with nothing to open when there is no example', () => {
    const setting = { key: 'new.setting', description: 'From the server.' };
    expect(helpFor(setting)).toBe('From the server.');
    expect(detailsFor(setting)).toEqual([]);
  });
});
