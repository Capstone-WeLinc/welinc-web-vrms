import { describe, expect, it } from 'vitest';
import { settingFixture } from '../../../test/settingFixture';
import { changeSummary, defaultText, rangeText, unitLabel, type ThresholdEdits } from './thresholds';

const hours = settingFixture({ label: 'Due soon' });
const percent = settingFixture({ key: 'p', label: 'Match', unit: '%', min: 10, max: 99, default: 70, value: 70 });
const toggle = settingFixture({ key: 't', label: 'Require costs', type: 'boolean', unit: null, min: null, max: null, default: false, value: false });
const clock = settingFixture({ key: 'c', label: 'Shift starts', type: 'time', unit: null, min: 0, max: 1435, step: 5, default: 420, value: 420 });
const edit = (edits: Record<string, string>): ThresholdEdits => Object.fromEntries(Object.entries(edits).map(([key, text]) => [key, { kind: 'value', text }]));

describe('changeSummary', () => {
  const all = [hours, percent, toggle, clock];

  it('spells out a single change', () => {
    expect(changeSummary(all, edit({ [hours.key]: '36' }))).toBe('Due soon: 24 → 36 hours');
    expect(changeSummary(all, edit({ p: '75' }))).toBe('Match: 70% → 75%');
    expect(changeSummary(all, edit({ t: 'true' }))).toBe('Require costs: off → on');
    expect(changeSummary(all, edit({ c: '08:00' }))).toBe('Shift starts: 07:00 → 08:00');
  });

  it('shows the default a reset goes back to', () => {
    expect(changeSummary([{ ...hours, value: 36, isDefault: false }], { [hours.key]: { kind: 'reset' } })).toBe('Due soon: 36 → 24 hours');
  });

  it('names two changes and counts the rest', () => {
    expect(changeSummary(all, edit({ [hours.key]: '36', p: '75' }))).toBe('Due soon and Match');
    expect(changeSummary(all, edit({ [hours.key]: '36', p: '75', t: 'true' }))).toBe('Due soon, Match and 1 more');
  });

  it('names the value to fix before anything else, and says nothing with no change', () => {
    expect(changeSummary(all, edit({ [hours.key]: '36', p: '5' }))).toBe('Fix Match first.');
    expect(changeSummary(all, {})).toBe('');
  });
});

describe('field captions', () => {
  it('gives the default and the range', () => {
    expect([defaultText(hours), rangeText(hours)]).toEqual(['24', '1 to 168']);
    expect([defaultText(toggle), rangeText(toggle)]).toEqual(['off', null]);
    expect([defaultText(clock), rangeText(clock)]).toEqual(['07:00', null]);
    expect(defaultText(settingFixture({ type: 'url', default: '' }))).toBe('empty');
  });

  it('reads an hour of the day as a time', () => {
    const hour = settingFixture({ unit: 'hour', min: 0, max: 23, default: 7 });
    expect([defaultText(hour), rangeText(hour), unitLabel('hour')]).toEqual(['07:00', '00:00 to 23:00', ':00']);
  });
});
