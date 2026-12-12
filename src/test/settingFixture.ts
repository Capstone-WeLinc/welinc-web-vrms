import type { Setting } from '../lib/api/settingsApi';

/** A value setting for tests. */
export function settingFixture(overrides: Partial<Setting> = {}): Setting {
  return {
    key: 'tickets.due_soon_hours',
    kind: 'value',
    group: 'Due dates',
    label: 'Warn this long before a due date',
    description: 'The full description from the server.',
    type: 'int',
    unit: 'hours',
    min: 1,
    max: 168,
    default: 24,
    value: 24,
    isDefault: true,
    hides: [],
    requires: [],
    module: null,
    updatedAt: null,
    updatedBy: null,
    ...overrides,
  };
}
