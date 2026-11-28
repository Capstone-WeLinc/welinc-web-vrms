import { describe, expect, it } from 'vitest';
import type { NotificationPreference, NotificationPreferences } from '../api/notificationsApi';
import { applyChange, applyReset, bellDisabled, bellNote, groupPreferences, resetChanges } from './preferences';

const pref = (over: Partial<NotificationPreference>): NotificationPreference => ({
  type: 'ticket.verified',
  label: 'Your ticket is verified and closed',
  group: 'Your work',
  bell: true,
  bellLocked: 'none',
  email: false,
  emailDefault: false,
  customized: false,
  ...over,
});

const view = (types: NotificationPreference[]): NotificationPreferences => ({ emailAvailable: true, types });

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
    expect(resetChanges(types)).toEqual([{ type: 'ticket.verified', bell: null, email: null }]);
    expect(applyReset(view(types)).types[0]).toMatchObject({ bell: true, email: false, customized: false });
  });
});
