import type { Setting } from '../../../lib/api/settingsApi';
import { groupValues } from './thresholds';

// How the settings pages lay out the server's catalog: the groups in reading order, each with a line
// on what it covers. Presentation only, so keys, rules and saving stay the server's.

export interface SettingGroup {
  /** The anchor behind its jump link. */
  id: string;
  title: string;
  help: string | null;
  settings: Setting[];
}

interface GroupRule {
  id: string;
  title: string;
  help: string;
  /** The catalog groups it takes. */
  from?: string[];
  /** Keys it takes whatever their catalog group. */
  keys?: string[];
}

const RULES: GroupRule[] = [
  { id: 'due-dates', title: 'Due dates', help: 'When a ticket turns Due soon and Overdue.', from: ['Due dates'] },
  {
    id: 'repeat-repairs',
    title: 'Repeat repairs',
    help: 'When a problem on the same truck counts as coming back.',
    keys: ['tickets.repeat_repair_days', 'repairs.repeatCount', 'repairs.repeatWindowDays'],
  },
  { id: 'tickets', title: 'Tickets', help: 'What a ticket needs before it moves on, and when it is flagged.', from: ['Tickets'] },
  { id: 'uploads', title: 'Uploads', help: 'How big files can be, and how many a ticket holds.', from: ['Files'] },
  { id: 'time-log', title: 'Time log', help: 'Shift hours, and when logged time is flagged.', from: ['Time log'] },
  { id: 'outsourcing', title: 'Outsourcing', help: 'When an outside shop job waits for approval.', from: ['Outsourcing'] },
  { id: 'knowledge-base', title: 'Knowledge base', help: 'Suggestions, and when a guide needs review.', from: ['Knowledge base'] },
  { id: 'ai', title: 'AI', help: 'How AI matches issues, and how often it runs.', from: ['AI'] },
  { id: 'analytics', title: 'Analytics', help: 'How much data a rate needs.', from: ['Analytics'] },
  { id: 'integration', title: 'Integration', help: 'How VRMS keeps in step with VMMMS and BMS.', from: ['Integration'] },
  { id: 'reports', title: 'Reports', help: 'When subscribed reports go out.', keys: ['reports.subscription_hour'] },
  { id: 'mechanic-dashboard', title: 'Mechanic dashboard', help: 'What mechanics see on their dashboard.', from: ['Mechanic dashboard'] },
  { id: 'email', title: 'Email by default', help: 'On means it starts on, off means it starts off. Anyone can still change their own.', from: ['Email by default'] },
  { id: 'push', title: 'Push by default', help: 'On means it starts on, for phones with the WeLinc app. Anyone can still change their own.', from: ['Push by default'] },
  { id: 'delivery', title: 'Delivery and history', help: 'How long email waits, and how long the bell keeps items.', from: ['Delivery and history'] },
];

const RULE_BY_KEY = new Map(RULES.flatMap((rule) => (rule.keys ?? []).map((key) => [key, rule] as const)));
const RULE_BY_GROUP = new Map(RULES.flatMap((rule) => (rule.from ?? []).map((group) => [group, rule] as const)));

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Every value setting in one titled group. A catalog group with no rule keeps its own name, at the end. */
export function arrangeGroups(settings: Setting[]): SettingGroup[] {
  const known = new Map<GroupRule, Setting[]>();
  const rest: SettingGroup[] = [];
  for (const { group, settings: values } of groupValues(settings)) {
    const left: Setting[] = [];
    for (const setting of values) {
      const rule = RULE_BY_KEY.get(setting.key) ?? RULE_BY_GROUP.get(group);
      if (rule) known.set(rule, [...(known.get(rule) ?? []), setting]);
      else left.push(setting);
    }
    if (left.length > 0) rest.push({ id: `group-${slug(group)}`, title: group, help: null, settings: left });
  }
  const ordered = RULES.flatMap((rule) => {
    const list = known.get(rule);
    return list ? [{ id: rule.id, title: rule.title, help: rule.help, settings: list }] : [];
  });
  return [...ordered, ...rest];
}

// ---------- Find a setting ----------

function matches(setting: Setting, title: string, words: string[]): boolean {
  const text = `${title} ${setting.group} ${setting.label} ${setting.description}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

/** The groups narrowed to the settings that hold every typed word. `keep` rows always stay, such as one with an error. */
export function findSettings(groups: SettingGroup[], query: string, keep: (setting: Setting) => boolean = () => false): SettingGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return groups;
  return groups.flatMap((group) => {
    const settings = group.settings.filter((s) => keep(s) || matches(s, group.title, words));
    return settings.length > 0 ? [{ ...group, settings }] : [];
  });
}

export function countSettings(groups: SettingGroup[]): number {
  return groups.reduce((total, group) => total + group.settings.length, 0);
}

// ---------- The four due times on one row ----------

const DUE_KEYS = ['tickets.due_hours_critical', 'tickets.due_hours_high', 'tickets.due_hours_medium', 'tickets.due_hours_low'];
const DUE_PRIORITY: Record<string, string> = {
  'tickets.due_hours_critical': 'Critical',
  'tickets.due_hours_high': 'High',
  'tickets.due_hours_medium': 'Medium',
  'tickets.due_hours_low': 'Low',
};

export function duePriority(key: string): string | null {
  return DUE_PRIORITY[key] ?? null;
}

/** The due times, most urgent first, apart from the group's other settings. */
export function splitDueTimes(settings: Setting[]): { due: Setting[]; others: Setting[] } {
  return {
    due: DUE_KEYS.flatMap((key) => settings.filter((s) => s.key === key)),
    others: settings.filter((s) => !DUE_KEYS.includes(s.key)),
  };
}
