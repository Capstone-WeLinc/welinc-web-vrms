import { describe, expect, it } from 'vitest';
import type { Setting } from '../../../lib/api/settingsApi';
import { dependentsTurningOff, missingRequirements, reasonError } from './modules';
import {
  clockToMinutes,
  formatAmount,
  isFamilySwitch,
  shiftEndWarning,
  groupValues,
  hasInvalidEdit,
  inScope,
  isCustom,
  minutesToClock,
  pendingChanges,
  shownText,
  thresholdError,
} from './thresholds';

function value(overrides: Partial<Setting> = {}): Setting {
  return {
    key: 'knowledge.repeat_threshold',
    kind: 'value',
    group: 'Knowledge base',
    label: 'Repairs that mark a repeat vehicle',
    description: '',
    type: 'int',
    unit: 'repairs',
    min: 2,
    max: 10,
    default: 2,
    value: 2,
    isDefault: true,
    hides: [],
    requires: [],
    module: 'knowledge',
    updatedAt: null,
    updatedBy: null,
    ...overrides,
  };
}

function mod(key: string, on: boolean, requires: string[] = []): Setting {
  return value({ key, kind: 'module', type: 'boolean', default: true, value: on, requires, module: null, min: null, max: null, unit: null });
}

describe('thresholds (spec 0012, AC-23)', () => {
  it('checks whole numbers inside the range, like the server', () => {
    const s = value();
    expect(thresholdError(s, '3')).toBeNull();
    expect(thresholdError(s, '')).toBe('Enter a number.');
    expect(thresholdError(s, '2.5')).toBe('Enter a whole number.');
    expect(thresholdError(s, '11')).toBe('Enter a number from 2 to 10.');
  });

  it('sends only edits that change something', () => {
    const settings = [value(), value({ key: 'b', value: 5, isDefault: false })];
    expect(
      pendingChanges(settings, {
        'knowledge.repeat_threshold': { kind: 'value', text: '2' },
        b: { kind: 'reset' },
      }),
    ).toEqual([{ key: 'b', reset: true }]);
    expect(pendingChanges(settings, { 'knowledge.repeat_threshold': { kind: 'value', text: ' 4 ' } })).toEqual([
      { key: 'knowledge.repeat_threshold', value: 4 },
    ]);
  });

  it('saves a yes or no value as a boolean and never flags it invalid (spec 0015)', () => {
    const toggle = value({ key: 'tickets.require_costs_to_close', type: 'boolean', default: false, value: false, min: null, max: null, unit: null, module: null });
    expect(pendingChanges([toggle], { [toggle.key]: { kind: 'value', text: 'true' } })).toEqual([{ key: toggle.key, value: true }]);
    expect(pendingChanges([toggle], { [toggle.key]: { kind: 'value', text: 'false' } })).toEqual([]);
    expect(hasInvalidEdit([toggle], { [toggle.key]: { kind: 'value', text: 'true' } })).toBe(false);
  });

  it('blocks Save on an invalid edit and leaves it out of the changes', () => {
    const settings = [value()];
    const edits = { 'knowledge.repeat_threshold': { kind: 'value', text: 'x' } } as const;
    expect(hasInvalidEdit(settings, edits)).toBe(true);
    expect(pendingChanges(settings, edits)).toEqual([]);
  });

  it('shows Custom when the shown value differs from the default', () => {
    expect(isCustom(value(), undefined)).toBe(false);
    expect(isCustom(value({ value: 5, isDefault: false }), undefined)).toBe(true);
    expect(isCustom(value({ value: 5, isDefault: false }), { kind: 'reset' })).toBe(false);
    expect(isCustom(value(), { kind: 'value', text: '4' })).toBe(true);
  });
});

describe('modules (spec 0012, AC-9, AC-22)', () => {
  it('lists the modules that turn off with one, transitively', () => {
    const settings = [mod('module.a', true), mod('module.b', true, ['module.a']), mod('module.c', true, ['module.b']), mod('module.d', true)];
    expect(dependentsTurningOff(settings, 'module.a').map((s) => s.key)).toEqual(['module.b', 'module.c']);
    expect(dependentsTurningOff(settings, 'module.d')).toEqual([]);
  });

  it('names the required modules that are off', () => {
    const settings = [mod('module.a', false), mod('module.b', false, ['module.a'])];
    expect(missingRequirements(settings, settings[1]).map((s) => s.key)).toEqual(['module.a']);
  });

  it('needs a reason of 5 to 500 characters', () => {
    expect(reasonError('  abc ')).not.toBeNull();
    expect(reasonError('Testing the switch')).toBeNull();
    expect(reasonError('x'.repeat(501))).not.toBeNull();
  });
});

describe('shownText and groupValues (spec 0012, AC-23)', () => {
  it('shows the edit, the default after a reset, else the saved value', () => {
    const setting = value({ value: 5, default: 2, isDefault: false });
    expect(shownText(setting, undefined)).toBe('5');
    expect(shownText(setting, { kind: 'value', text: '7' })).toBe('7');
    expect(shownText(setting, { kind: 'reset' })).toBe('2');
  });

  it('groups only value settings by their catalog group, in catalog order', () => {
    const groups = groupValues([
      mod('module.ai', true),
      value({ key: 'a', group: 'Knowledge base' }),
      value({ key: 'b', group: 'Repairs' }),
      value({ key: 'c', group: 'Knowledge base' }),
    ]);
    expect(groups.map((g) => g.group)).toEqual(['Knowledge base', 'Repairs']);
    expect(groups[0].settings.map((s) => s.key)).toEqual(['a', 'c']);
  });

  it('gives no groups when there are no values', () => {
    expect(groupValues([mod('module.ai', true)])).toEqual([]);
  });
});

describe('inScope (spec 0031, AC-20)', () => {
  it('puts notifications.* keys in Notifications and every other value in Thresholds', () => {
    expect(inScope({ key: 'notifications.email.ticket_assigned' }, 'notifications')).toBe(true);
    expect(inScope({ key: 'notifications.email_delay_minutes' }, 'thresholds')).toBe(false);
    expect(inScope({ key: 'tickets.due_soon_hours' }, 'thresholds')).toBe(true);
    expect(inScope({ key: 'tickets.due_soon_hours' }, 'notifications')).toBe(false);
  });
});

describe('time settings (spec 0039)', () => {
  const timeSetting = (overrides: Partial<Setting> = {}) =>
    value({
      key: 'timelog.shift_start',
      label: 'Shift start',
      type: 'time',
      unit: null,
      min: 0,
      max: 1435,
      step: 5,
      default: 480,
      value: 480,
      isDefault: true,
      module: null,
      ...overrides,
    });

  it('converts between minutes after midnight and HH:MM', () => {
    expect(minutesToClock(0)).toBe('00:00');
    expect(minutesToClock(480)).toBe('08:00');
    expect(minutesToClock(1080)).toBe('18:00');
    expect(minutesToClock(1435)).toBe('23:55');
    expect(clockToMinutes('08:00')).toBe(480);
    expect(clockToMinutes('18:05:00')).toBe(1085);
    expect(clockToMinutes('')).toBeNull();
    expect(clockToMinutes('08:')).toBeNull();
    expect(clockToMinutes('25:00')).toBeNull();
  });

  it('shows HH:MM for stored, edited and reset values', () => {
    const s = timeSetting({ value: 540, default: 480, isDefault: false });
    expect(shownText(s, undefined)).toBe('09:00');
    expect(shownText(s, { kind: 'value', text: '10:30' })).toBe('10:30');
    expect(shownText(s, { kind: 'reset' })).toBe('08:00');
  });

  it('shows Enter a time. when empty or incomplete and checks step and max', () => {
    const s = timeSetting();
    expect(thresholdError(s, '')).toBe('Enter a time.');
    expect(thresholdError(s, '08:')).toBe('Enter a time.');
    expect(thresholdError(s, '08:00')).toBeNull();
    expect(thresholdError(s, '08:03')).toBe('Enter a time in 5-minute steps.');
    expect(thresholdError(s, '23:59')).toBe('Enter a time from 00:00 to 23:55.');
  });

  it('saves minutes after midnight, tracks Custom badge and drops unchanged edits', () => {
    const s = timeSetting();
    expect(isCustom(s, undefined)).toBe(false);
    expect(isCustom(s, { kind: 'value', text: '08:00' })).toBe(false);
    expect(isCustom(s, { kind: 'value', text: '08:30' })).toBe(true);
    expect(isCustom(timeSetting({ value: 540, isDefault: false }), { kind: 'reset' })).toBe(false);

    expect(pendingChanges([s], { [s.key]: { kind: 'value', text: '08:00' } })).toEqual([]);
    expect(pendingChanges([s], { [s.key]: { kind: 'value', text: '18:00' } })).toEqual([
      { key: 'timelog.shift_start', value: 1080 },
    ]);
    expect(hasInvalidEdit([s], { [s.key]: { kind: 'value', text: '' } })).toBe(true);
  });
});

describe('link settings', () => {
  const link = () => value({ key: 'dashboard.phone_app_url', type: 'url', unit: null, min: null, max: null, default: 'https://a.test/x.apk', value: 'https://a.test/x.apk', module: null });

  it('accepts http and https links and an empty link', () => {
    expect(thresholdError(link(), 'https://b.test/y.apk')).toBeNull();
    expect(thresholdError(link(), 'http://b.test')).toBeNull();
    expect(thresholdError(link(), '')).toBeNull();
  });

  it('rejects other text', () => {
    expect(thresholdError(link(), 'ftp://b.test')).not.toBeNull();
    expect(thresholdError(link(), 'not a link')).not.toBeNull();
    expect(thresholdError(link(), ' https://b.test')).not.toBeNull();
  });

  it('saves the text as typed', () => {
    const s = link();
    expect(pendingChanges([s], { [s.key]: { kind: 'value', text: 'https://b.test' } })).toEqual([{ key: s.key, value: 'https://b.test' }]);
    expect(pendingChanges([s], { [s.key]: { kind: 'value', text: '' } })).toEqual([{ key: s.key, value: '' }]);
  });
});

describe('formatAmount units', () => {
  it('reads percent, pesos and an hour of the day', () => {
    expect(formatAmount(70, '%')).toBe('70%');
    expect(formatAmount(10, 'percent')).toBe('10%');
    expect(formatAmount(20000, 'pesos')).toBe('₱20,000');
    expect(formatAmount(7, 'hour')).toBe('07:00');
    expect(formatAmount(1, 'repairs')).toBe('1 repair');
  });
});

describe('shift end warning and notification families', () => {
  const time = (key: string, v: number) => value({ key, type: 'time', unit: null, min: 0, max: 1435, default: v, value: v, module: null });
  it('warns when the shift ends before it starts', () => {
    const list = [time('timelog.shift_start', 420), time('timelog.shift_end', 1020)];
    expect(shiftEndWarning(list, {})).toBeNull();
    expect(shiftEndWarning(list, { 'timelog.shift_end': { kind: 'value', text: '06:00' } })).not.toBeNull();
  });
  it('knows the notification switches', () => {
    expect(isFamilySwitch({ key: 'notifications.email.ticket_assigned' })).toBe(true);
    expect(isFamilySwitch({ key: 'notifications.email_delay_minutes' })).toBe(false);
  });
});
