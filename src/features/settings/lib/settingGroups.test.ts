import { describe, expect, it } from 'vitest';
import { settingFixture } from '../../../test/settingFixture';
import { arrangeGroups, countSettings, duePriority, findSettings, splitDueTimes } from './settingGroups';

const due = (name: string) => settingFixture({ key: `tickets.due_hours_${name}`, label: `${name} repairs are due within` });
const catalog = [
  settingFixture({ key: 'module.ai', kind: 'module', group: 'Modules' }),
  settingFixture({ key: 'ai.pause_minutes', group: 'AI', label: 'Pause length' }),
  settingFixture({ key: 'tickets.require_costs_to_close', group: 'Tickets', label: 'Require costs before closing' }),
  due('low'),
  due('critical'),
  due('high'),
  due('medium'),
  settingFixture(),
  settingFixture({ key: 'tickets.repeat_repair_days', group: 'Tickets', label: 'Comeback window' }),
  settingFixture({ key: 'uploads.max_file_mb', group: 'Files', label: 'Largest file' }),
  settingFixture({ key: 'repairs.repeatCount', group: 'Integration', label: 'Recurring issue' }),
  settingFixture({ key: 'costs.limit', group: 'Costs & limits', label: 'Cost limit' }),
];

describe('arrangeGroups', () => {
  const groups = arrangeGroups(catalog);

  it('orders the groups, due dates first, and leaves modules out', () => {
    expect(groups.map((g) => g.id)).toEqual(['due-dates', 'repeat-repairs', 'tickets', 'uploads', 'ai', 'group-costs-limits']);
  });

  it('gathers the repeat rules from two catalog groups', () => {
    expect(groups[1].settings.map((s) => s.key)).toEqual(['tickets.repeat_repair_days', 'repairs.repeatCount']);
  });

  it('keeps every value setting exactly once, an unknown group under its own name', () => {
    const keys = groups.flatMap((g) => g.settings.map((s) => s.key));
    expect(keys.sort()).toEqual(catalog.filter((s) => s.kind === 'value').map((s) => s.key).sort());
    expect(groups[groups.length - 1]).toMatchObject({ title: 'Costs & limits', help: null });
  });
});

describe('findSettings', () => {
  const groups = arrangeGroups(catalog);
  const keys = (query: string, keep?: Parameters<typeof findSettings>[2]) => findSettings(groups, query, keep).flatMap((g) => g.settings.map((s) => s.key));

  it('shows everything for an empty search', () => {
    expect(findSettings(groups, '  ')).toBe(groups);
  });

  it('matches names and group titles, whatever the case and word order', () => {
    expect(keys('FILE largest')).toEqual(['uploads.max_file_mb']);
    expect(keys('uploads')).toEqual(['uploads.max_file_mb']);
    expect(keys('nothing like this')).toEqual([]);
  });

  it('keeps a row with an error on the page', () => {
    expect(keys('largest', (s) => s.key === 'ai.pause_minutes')).toEqual(['uploads.max_file_mb', 'ai.pause_minutes']);
  });

  it('counts what it found', () => {
    expect(countSettings(findSettings(groups, 'repairs are due'))).toBe(4);
  });
});

describe('splitDueTimes', () => {
  it('puts the four due times first, most urgent first', () => {
    const { due: times, others } = splitDueTimes(arrangeGroups(catalog)[0].settings);
    expect(times.map((s) => duePriority(s.key))).toEqual(['Critical', 'High', 'Medium', 'Low']);
    expect(others.map((s) => s.key)).toEqual(['tickets.due_soon_hours']);
  });
});
