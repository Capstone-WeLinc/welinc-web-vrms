import { describe, expect, it } from 'vitest';
import { ALL_MODULES_ON, type PermissionKey } from '../../lib/permissions/keys';
import { HELP_STEP_IDS, HELP_TIP_IDS, introFor, stepsFor, tipFor, type Can } from './helpContent';

// covers: spec 0054 AC-3, AC-4 and AC-10 (steps, intro and tips by key, never by role)

// The default roles' keys that matter here (welinc-auth's prisma/catalog/vrms.ts)
const ADMIN: PermissionKey[] = [
  'ticket.view',
  'ticket.view_all',
  'ticket.create',
  'ticket.verify',
  'integration.respond',
  'analytics.view',
  'reports.view',
  'knowledge.view',
  'knowledge.edit',
  'team.manage',
];
const CHIEF: PermissionKey[] = [
  'ticket.view',
  'ticket.view_all',
  'ticket.work',
  'ticket.verify',
  'integration.respond',
  'analytics.view',
  'reports.view',
  'knowledge.view',
  'knowledge.edit',
];
const MECHANIC: PermissionKey[] = ['ticket.view', 'ticket.work', 'knowledge.view'];

const canOf = (keys: PermissionKey[]): Can => (key) => keys.includes(key);
const ids = (keys: PermissionKey[], modules = ALL_MODULES_ON) => stepsFor(canOf(keys), modules).map((s) => s.id);

describe('stepsFor (AC-3)', () => {
  it('gives each default role the lists in the spec', () => {
    expect(ids(ADMIN)).toEqual(['repairs', 'new-repair', 'referrals', 'reports']);
    expect(ids(CHIEF)).toEqual(['repairs', 'ticket', 'referrals', 'reports']);
    expect(ids(MECHANIC)).toEqual(['my-repairs', 'ticket', 'knowledge']);
  });

  it('caps at four, in the fixed order', () => {
    const everything = [...ADMIN, 'ticket.work'] as PermissionKey[];
    expect(ids(everything)).toEqual(['repairs', 'ticket', 'new-repair', 'referrals']);
  });

  it('leaves out a step whose module is off', () => {
    expect(ids(MECHANIC, { ...ALL_MODULES_ON, knowledge: false })).toEqual(['my-repairs', 'ticket']);
    expect(ids(['analytics.view'], { ...ALL_MODULES_ON, analytics: false })).toEqual([]);
  });

  it('gives no steps to someone with no pages', () => {
    expect(ids([])).toEqual([]);
  });
});

describe('introFor (AC-4)', () => {
  it('takes the first match', () => {
    expect(introFor(canOf(MECHANIC))).toMatch(/^Your repairs come to you/);
    expect(introFor(canOf(ADMIN))).toMatch(/^You run the repair desk/);
    expect(introFor(canOf(CHIEF))).toMatch(/^You run the garage floor/);
    expect(introFor(canOf(['ticket.view', 'ticket.view_all']))).toMatch(/^You follow repairs/);
    expect(introFor(canOf([]))).toBe('Here is where to start.');
  });
});

describe('tipFor (AC-10)', () => {
  it('changes the list tip with ticket.view_all', () => {
    expect(tipFor('repairs', canOf(CHIEF)).title).toBe('Repair tickets');
    expect(tipFor('repairs', canOf(MECHANIC)).title).toBe('My repairs');
    expect(tipFor('dashboard', canOf(ADMIN)).text).not.toBe(tipFor('dashboard', canOf(MECHANIC)).text);
  });

  it('changes the knowledge tip with knowledge.edit', () => {
    expect(tipFor('knowledge', canOf(ADMIN)).text).toMatch(/Write and publish/);
    expect(tipFor('knowledge', canOf(MECHANIC)).text).toMatch(/Suggest a change/);
  });

  it('keeps every tip at three sentences or fewer, with no role name', () => {
    for (const keys of [ADMIN, CHIEF, MECHANIC]) {
      for (const id of HELP_TIP_IDS) {
        const { text } = tipFor(id, canOf(keys));
        expect(text.split(/[.!?](\s|$)/).filter((s) => s.trim()).length).toBeLessThanOrEqual(3);
        expect(text).not.toMatch(/admin|chief|mechanic\b/i);
      }
    }
  });
});

describe('ids', () => {
  // The backend's help-ids.spec.ts holds the same fixture
  it('match the backend lists', () => {
    expect([...HELP_STEP_IDS]).toEqual(['repairs', 'my-repairs', 'ticket', 'new-repair', 'referrals', 'reports', 'analytics', 'knowledge', 'users']);
    expect([...HELP_TIP_IDS]).toEqual(['dashboard', 'repairs', 'ticket', 'new-repair', 'referrals', 'history', 'reports', 'knowledge']);
  });
});
