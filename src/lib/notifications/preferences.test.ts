import { describe, expect, it } from 'vitest';
import type { NotificationPreference, NotificationPreferences } from '../api/notificationsApi';
import {
  applyChange,
  applyReset,
  bellDisabled,
  bellNote,
  groupPreferences,
  resetChanges,
  showPushColumn,
} from './preferences';

const pref = (over: Partial<NotificationPreference>): NotificationPreference => ({
  type: 'ticket.verified',
  label: 'Your ticket is verified and closed',
  group: 'Your work',
  bell: true,
  bellLocked: 'none',
  email: false,
  emailDefault: false,
  push: { value: false, default: false },
  customized: false,
  ...over,
});

const view = (types: NotificationPreference[]): NotificationPreferences => ({
  emailAvailable: true,
  pushAvailable: true,
  hasPushDevice: true,
  types,
});

describe('bell settings rules (spec 0031)', () => {
  it('groups types in the settings order and drops empty groups', () => {
    const groups = groupPreferences([
      pref({ type: 'referral.received', group: 'Other systems' }),
      pref({ type: 'ticket.assigned', group: 'Your work' }),
    ]);
    expect(groups.map((g) => g.group)).toEqual(['Your work', 'Other systems']);
  });

  it('locks the Bell fully for own work and explains overdue (AC-18)', () => {
    expect(bellNote({ bellLocked: 'all' })).toBe('Always on for your own work');
    expect(bellDisabled({ bellLocked: 'all' })).toBe(true);
    expect(bellNote({ bellLocked: 'assigned' })).toBe('Your own tickets always reach the bell');
    expect(bellDisabled({ bellLocked: 'assigned' })).toBe(false);
    expect(bellNote({ bellLocked: 'none' })).toBeNull();
  });

  it('shows a moved switch at once and marks the type as chosen (AC-19)', () => {
    const next = applyChange(view([pref({}), pref({ type: 'ticket.cancelled' })]), { type: 'ticket.verified', email: true });
    expect(next.types[0]).toMatchObject({ email: true, bell: true, customized: true });
    expect(next.types[1].customized).toBe(false);
  });

  it('resets with null for every type and shows the defaults (AC-19)', () => {
    const types = [pref({ bell: false, email: true, customized: true, emailDefault: false })];
    expect(resetChanges(types)).toEqual([{ type: 'ticket.verified', bell: null, email: null, push: null }]);
    expect(applyReset(view(types)).types[0]).toMatchObject({ bell: true, email: false, customized: false });
  });
});

describe('push column rules (spec 0035)', () => {
  it('shows a moved Push switch at once, keeps its default and marks the type as chosen (AC-23a)', () => {
    const next = applyChange(view([pref({ push: { value: true, default: true } })]), { type: 'ticket.verified', push: false });
    expect(next.types[0]).toMatchObject({ push: { value: false, default: true }, bell: true, email: false, customized: true });
  });

  it('leaves Push alone when another switch moves', () => {
    const next = applyChange(view([pref({ push: { value: true, default: false } })]), { type: 'ticket.verified', bell: false });
    expect(next.types[0].push).toEqual({ value: true, default: false });
  });

  it('puts Push back to its Settings default on Reset (AC-20)', () => {
    const types = [pref({ push: { value: false, default: true }, customized: true })];
    expect(applyReset(view(types)).types[0].push).toEqual({ value: true, default: true });
  });

  it('shows the Push column only with a phone and push on the server (AC-23, AC-23a)', () => {
    expect(showPushColumn({ pushAvailable: true, hasPushDevice: true })).toBe(true);
    expect(showPushColumn({ pushAvailable: true, hasPushDevice: false })).toBe(false);
    expect(showPushColumn({ pushAvailable: false, hasPushDevice: true })).toBe(false);
  });
});
