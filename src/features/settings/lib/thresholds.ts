import type { Setting, SettingChange } from '../../../lib/api/settingsApi';

// Spec 0012, AC-23: the Thresholds section's edits, as pure functions so Vitest can run them.

const amountFormat = new Intl.NumberFormat('en-PH');

/** `1,095 days`. A value of 1 takes the singular unit (`1 repair`); the catalog units are plurals. Percent reads `70%`, pesos `₱20,000`, an hour of the day `07:00`. */
export function formatAmount(value: number, unit?: string | null): string {
  const number = amountFormat.format(value);
  if (!unit) return number;
  if (unit === '%' || unit === 'percent') return `${number}%`;
  if (unit === 'pesos') return `₱${number}`;
  if (unit === 'hour') return `${String(value).padStart(2, '0')}:00`;
  return `${number} ${value === 1 && unit.endsWith('s') ? unit.slice(0, -1) : unit}`;
}

/** The unit inside a number field. An hour of the day reads `7 :00`. */
export function unitLabel(unit: string | null | undefined): string {
  if (unit === 'percent') return '%';
  if (unit === 'hour') return ':00';
  return unit ?? '';
}

/** Minutes after midnight (`480`) as `HH:MM` (`08:00`). */
export function minutesToClock(minutes: number): string {
  const total = Math.max(0, Math.min(1439, Math.trunc(minutes)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Parses `HH:MM` (or `HH:MM:00`) into minutes after midnight; null when empty or incomplete. */
export function clockToMinutes(text: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/.exec(text.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** A typed value not saved yet, or a reset back to the default. */
export type ThresholdEdit = { kind: 'value'; text: string } | { kind: 'reset' };
export type ThresholdEdits = Record<string, ThresholdEdit>;

/** An empty link is allowed (the server decides if this one may be empty); else http or https, at most 500 characters. */
export function urlError(text: string): string | null {
  if (text === '') return null;
  if (text !== text.trim() || text.length > 500) return 'Enter a link of at most 500 characters, with no spaces around it.';
  try {
    const parsed = new URL(text);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return null;
  } catch {
    // falls through to the message
  }
  return 'Enter a link that starts with http:// or https://.';
}

/** The same rules the server checks (AC-6), worded for the field. Null when the text is valid. */
export function thresholdError(setting: Setting, text: string): string | null {
  // A yes or no value (spec 0015) is a switch: its text is only ever 'true' or 'false'
  if (setting.type === 'boolean') return null;
  const trimmed = text.trim();
  if (setting.type === 'url') return urlError(text);
  if (setting.type === 'time') {
    const minutes = clockToMinutes(trimmed);
    if (minutes === null) return 'Enter a time.';
    if ((setting.min != null && minutes < setting.min) || (setting.max != null && minutes > setting.max)) {
      return `Enter a time from ${minutesToClock(setting.min ?? 0)} to ${minutesToClock(setting.max ?? 1435)}.`;
    }
    if (setting.step != null && setting.step > 0 && minutes % setting.step !== 0) {
      return `Enter a time in ${setting.step}-minute steps.`;
    }
    return null;
  }
  if (trimmed === '') return 'Enter a number.';
  if (!/^-?\d+$/.test(trimmed)) return 'Enter a whole number.';
  const value = Number(trimmed);
  if (setting.min != null && setting.max != null && (value < setting.min || value > setting.max)) {
    return `Enter a number from ${formatAmount(setting.min)} to ${formatAmount(setting.max)}.`;
  }
  return null;
}

/** What the field shows: the edit, else the effective value. */
export function shownText(setting: Setting, edit: ThresholdEdit | undefined): string {
  if (setting.type === 'time') {
    if (edit?.kind === 'reset') return minutesToClock(Number(setting.default));
    if (edit?.kind === 'value') return edit.text;
    return minutesToClock(Number(setting.value));
  }
  if (edit?.kind === 'reset') return String(setting.default);
  if (edit?.kind === 'value') return edit.text;
  return String(setting.value);
}

/** True when the shown value differs from the default, for the Changed badge. */
export function isCustom(setting: Setting, edit: ThresholdEdit | undefined): boolean {
  if (edit?.kind === 'reset') return false;
  if (edit?.kind === 'value') {
    if (setting.type === 'time') {
      const minutes = clockToMinutes(edit.text);
      return minutes !== null ? minutes !== Number(setting.default) : true;
    }
    return edit.text.trim() !== String(setting.default);
  }
  return !setting.isDefault;
}

/**
 * The edits that would change something, as the save body's changes. An edit back to the value
 * already saved is dropped, and so is a reset of a value that is already the default.
 */
export function pendingChanges(settings: Setting[], edits: ThresholdEdits): SettingChange[] {
  const changes: SettingChange[] = [];
  for (const setting of settings) {
    const edit = edits[setting.key];
    if (!edit) continue;
    if (edit.kind === 'reset') {
      if (!setting.isDefault) changes.push({ key: setting.key, reset: true });
      continue;
    }
    if (thresholdError(setting, edit.text) !== null) continue;
    const value =
      setting.type === 'boolean'
        ? edit.text.trim() === 'true'
        : setting.type === 'time'
          ? clockToMinutes(edit.text)!
          : setting.type === 'url'
            ? edit.text
            : Number(edit.text.trim());
    if (value !== setting.value) changes.push({ key: setting.key, value });
  }
  return changes;
}

/** True when any edited field breaks its rules, which blocks Save. */
export function hasInvalidEdit(settings: Setting[], edits: ThresholdEdits): boolean {
  return settings.some((setting) => {
    const edit = edits[setting.key];
    return edit?.kind === 'value' && thresholdError(setting, edit.text) !== null;
  });
}

/** The values grouped by catalog group, in catalog order. */
export function groupValues(settings: Setting[]): { group: string; settings: Setting[] }[] {
  const groups = new Map<string, Setting[]>();
  for (const setting of settings) {
    if (setting.kind !== 'value') continue;
    groups.set(setting.group, [...(groups.get(setting.group) ?? []), setting]);
  }
  return [...groups].map(([group, list]) => ({ group, settings: list }));
}

/**
 * Which values a section edits. Notifications (spec 0031, AC-20) holds every `notifications.*`
 * key; Thresholds holds every other value.
 */
export type ValuesScope = 'thresholds' | 'notifications';

export function inScope(setting: Pick<Setting, 'key'>, scope: ValuesScope): boolean {
  return setting.key.startsWith('notifications.') === (scope === 'notifications');
}

/** Notification default switches (email and push) share one description, shown once above the group. */
export function isFamilySwitch(setting: Pick<Setting, 'key'>): boolean {
  return /^notifications\.(email|push)\./.test(setting.key);
}

/** A warning for the shift end when, as shown, it is not after the shift start (the server checks each value alone). */
export function shiftEndWarning(settings: Setting[], edits: ThresholdEdits): string | null {
  const start = settings.find((s) => s.key === 'timelog.shift_start');
  const end = settings.find((s) => s.key === 'timelog.shift_end');
  if (!start || !end) return null;
  const minutes = (s: Setting) => clockToMinutes(shownText(s, edits[s.key]));
  const a = minutes(start);
  const b = minutes(end);
  if (a === null || b === null || b > a) return null;
  return 'The shift ends before it starts. A clock would stop itself at the wrong time.';
}

/** A setting's default as its field shows it: `24`, `07:00`, `on`. */
export function defaultText(setting: Setting): string {
  if (setting.type === 'boolean') return setting.default ? 'on' : 'off';
  if (setting.type === 'url') return String(setting.default) || 'empty';
  if (setting.type === 'time') return minutesToClock(Number(setting.default));
  return formatAmount(Number(setting.default), setting.unit === 'hour' ? 'hour' : null);
}

/** `1 to 168`, the caption beside the default; null when the setting has no range worth naming. */
export function rangeText(setting: Setting): string | null {
  if (setting.type !== 'int' || setting.min == null || setting.max == null) return null;
  const unit = setting.unit === 'hour' ? 'hour' : null;
  return `${formatAmount(setting.min, unit)} to ${formatAmount(setting.max, unit)}`;
}

function sideText(setting: Setting, value: Setting['value'], withUnit: boolean): string {
  if (setting.type === 'boolean') return value ? 'on' : 'off';
  if (setting.type === 'url') return String(value) || 'empty';
  if (setting.type === 'time') return minutesToClock(Number(value));
  // "24 → 36 hours" says a word once; a sign stays on both sides, as in "70% → 75%"
  const sign = ['%', 'percent', 'pesos', 'hour'].includes(setting.unit ?? '');
  return formatAmount(Number(value), withUnit || sign ? setting.unit : null);
}

/** What the unsaved changes bar says after the count: the one change in full, else the names. */
export function changeSummary(settings: Setting[], edits: ThresholdEdits, nameOf: (setting: Setting) => string = (s) => s.label): string {
  const broken = settings.find((s) => hasInvalidEdit([s], edits));
  if (broken) return `Fix ${nameOf(broken)} first.`;
  const byKey = new Map(settings.map((s) => [s.key, s]));
  const changes = pendingChanges(settings, edits).flatMap((change) => {
    const setting = byKey.get(change.key);
    return setting ? [{ setting, after: 'reset' in change ? setting.default : change.value }] : [];
  });
  if (changes.length === 0) return '';
  if (changes.length === 1) {
    const [{ setting, after }] = changes;
    if (setting.type === 'url') return nameOf(setting);
    return `${nameOf(setting)}: ${sideText(setting, setting.value, false)} → ${sideText(setting, after, true)}`;
  }
  const names = changes.slice(0, 2).map(({ setting }) => nameOf(setting));
  const more = changes.length - names.length;
  return more > 0 ? `${names.join(', ')} and ${more} more` : names.join(' and ');
}
