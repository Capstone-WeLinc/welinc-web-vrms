import { AxiosError, type AxiosResponse } from 'axios';
import { describe, expect, it } from 'vitest';
import { buildAbility, DENIED_MESSAGE } from '../../../lib/permissions/keys';
import { targetPath } from '../../../lib/notifications/notificationDisplay';
import { groupPreferences } from '../../../lib/notifications/preferences';
import type { TicketTimeEntry } from '../../../types';
import {
  addTimeEntrySchema,
  buildAddTimePayload,
  buildEditTimePayload,
  canManageTimeEntries,
  classifyTimeError,
  editTimeEntrySchema,
  entryActions,
  manilaInputToIso,
  pickableMechanicsForTime,
  timeReasonOnlySchema,
  toManilaInput,
  viewerMechanicId,
} from './timeCorrections';

function makeEntry(over: Partial<TicketTimeEntry> = {}): TicketTimeEntry {
  return {
    id: 'entry-1',
    mechanicId: 'mech-1',
    mechanicName: 'Mechanic A',
    startedAt: '2026-12-08T00:00:00.000Z', // 08:00 Manila
    endedAt: '2026-12-08T02:00:00.000Z', // 10:00 Manila
    seconds: 7200,
    startSource: 'WEB',
    endSource: 'WEB',
    endReason: 'PAUSE',
    marks: {
      web: true,
      offline: false,
      adjusted: false,
      backdated: false,
      autoStoppedAt: null,
      corrected: null,
      removed: null,
    },
    ...over,
  };
}

function apiErr(status: number, code: string | undefined, message: string) {
  const response = { status, data: { code, message } } as AxiosResponse;
  return new AxiosError('request failed', 'ERR', undefined, undefined, response);
}

describe('Manila datetime-local conversion', () => {
  it('converts ISO timestamps to Asia/Manila wall time regardless of host zone', () => {
    // 2026-12-07T16:30:00Z is 2026-12-08 00:30 in Manila (+08:00)
    expect(toManilaInput('2026-12-07T16:30:00.000Z')).toBe('2026-12-08T00:30');
    expect(toManilaInput('2026-12-08T09:15:42.500Z')).toBe('2026-12-08T17:15');
    expect(toManilaInput(null)).toBe('');
    expect(toManilaInput('not-a-date')).toBe('');
  });

  it('parses Manila wall time inputs back to UTC ISO instants and rejects bad calendar dates', () => {
    expect(manilaInputToIso('2026-12-08T08:00')).toBe('2026-12-08T00:00:00.000Z');
    expect(manilaInputToIso('2026-12-08T00:30')).toBe('2026-12-07T16:30:00.000Z');
    expect(manilaInputToIso('2026-02-31T09:00')).toBeNull();
    expect(manilaInputToIso('')).toBeNull();
    expect(manilaInputToIso('2026-12-08')).toBeNull();
  });
});

describe('canManageTimeEntries and pickableMechanicsForTime', () => {
  it('allows managing on open or unlocked tickets when can.manage is true', () => {
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'IN_PROGRESS' })).toBe(true);
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'FOR_VERIFICATION' })).toBe(true);
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'CLOSED' })).toBe(false);
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'CANCELLED' })).toBe(false);
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'CLOSED', isUnlocked: true })).toBe(true);
    expect(canManageTimeEntries({ can: { clock: false, manage: false } }, { status: 'IN_PROGRESS' })).toBe(false);
    expect(canManageTimeEntries({ can: { clock: false, manage: true } }, { status: 'IN_PROGRESS' }, true)).toBe(false);
  });

  it('finds the viewer mechanic id and removes the viewer from pickable mechanics', () => {
    const myId = viewerMechanicId({
      totals: {
        allSeconds: 3600,
        perPerson: [
          { mechanicId: 'mech-1', name: 'Mechanic A', isMe: false, seconds: 1800, running: false, runningSince: null, lastEndedAt: null },
          { mechanicId: 'mech-2', name: 'Mechanic B', isMe: true, seconds: 1800, running: false, runningSince: null, lastEndedAt: null },
        ],
      },
    });
    expect(myId).toBe('mech-2');
    expect(
      pickableMechanicsForTime(
        [
          { id: 'mech-1', name: 'Mechanic A' },
          { id: 'mech-2', name: 'Mechanic B' },
        ],
        myId,
      ),
    ).toEqual([{ id: 'mech-1', name: 'Mechanic A' }]);
    expect(pickableMechanicsForTime([{ id: 'mech-2', name: 'Mechanic B' }], myId)).toEqual([]);
  });
});

describe('entryActions', () => {
  it('gives Change times, Stop clock and Remove for another person’s running entry', () => {
    const running = makeEntry({ mechanicId: 'mech-1', endedAt: null });
    expect(entryActions(running, { canManage: true, myMechanicId: 'mech-2' })).toEqual(['edit', 'stop', 'remove']);
  });

  it('gives Change times and Remove for another person’s finished entry', () => {
    const ended = makeEntry({ mechanicId: 'mech-1' });
    expect(entryActions(ended, { canManage: true, myMechanicId: 'mech-2' })).toEqual(['edit', 'remove']);
  });

  it('gives no menu for the viewer’s own entry, a removed entry, or when managing is off', () => {
    const own = makeEntry({ mechanicId: 'mech-2', endedAt: null });
    const removed = makeEntry({
      mechanicId: 'mech-1',
      marks: { ...makeEntry().marks, removed: { at: '2026-12-08T03:00:00.000Z', byName: 'Chief', reason: 'Wrong truck' } },
    });
    expect(entryActions(own, { canManage: true, myMechanicId: 'mech-2' })).toEqual([]);
    expect(entryActions(removed, { canManage: true, myMechanicId: 'mech-2' })).toEqual([]);
    expect(entryActions(makeEntry(), { canManage: false, myMechanicId: 'mech-2' })).toEqual([]);
  });
});

describe('validation schemas and payload builders', () => {
  it('validates add time entry form and builds UTC ISO payload', () => {
    const valid = addTimeEntrySchema.safeParse({
      mechanicId: 'mech-1',
      startedAt: '2026-12-08T08:00',
      endedAt: '2026-12-08T10:30',
      reason: '  Forgot to tap start  ',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(buildAddTimePayload(valid.data)).toEqual({
        mechanicId: 'mech-1',
        startedAt: '2026-12-08T00:00:00.000Z',
        endedAt: '2026-12-08T02:30:00.000Z',
        reason: 'Forgot to tap start',
      });
    }

    const inverted = addTimeEntrySchema.safeParse({
      mechanicId: 'mech-1',
      startedAt: '2026-12-08T10:00',
      endedAt: '2026-12-08T10:00',
      reason: 'Missed entry',
    });
    expect(inverted.success).toBe(false);
    if (!inverted.success) expect(inverted.error.issues[0].path).toEqual(['endedAt']);

    const shortReason = addTimeEntrySchema.safeParse({
      mechanicId: 'mech-1',
      startedAt: '2026-12-08T08:00',
      endedAt: '2026-12-08T09:00',
      reason: '  ok  ',
    });
    expect(shortReason.success).toBe(false);
    if (!shortReason.success) expect(shortReason.error.issues[0].path).toEqual(['reason']);
  });

  it('sends only changed fields on edit and never sends an untouched time field', () => {
    const initial = { startedAt: '2026-12-08T08:00', endedAt: '2026-12-08T10:00', running: false };

    expect(
      buildEditTimePayload(
        { startedAt: '2026-12-08T08:00', endedAt: '2026-12-08T10:00', reason: 'No change' },
        initial,
      ),
    ).toBeNull();

    expect(
      buildEditTimePayload(
        { startedAt: '2026-12-08T08:00', endedAt: '2026-12-08T09:30', reason: '  Left bay early  ' },
        initial,
      ),
    ).toEqual({
      endedAt: '2026-12-08T01:30:00.000Z',
      reason: 'Left bay early',
    });

    expect(
      buildEditTimePayload(
        { startedAt: '2026-12-08T08:15', endedAt: '2026-12-08T10:00', reason: 'Started later' },
        initial,
      ),
    ).toEqual({
      startedAt: '2026-12-08T00:15:00.000Z',
      reason: 'Started later',
    });

    expect(
      buildEditTimePayload(
        { startedAt: '2026-12-08T08:15', endedAt: '2026-12-08T09:30', reason: 'Both changed' },
        initial,
      ),
    ).toEqual({
      startedAt: '2026-12-08T00:15:00.000Z',
      endedAt: '2026-12-08T01:30:00.000Z',
      reason: 'Both changed',
    });
  });

  it('sends only startedAt when editing a running entry and ignores endedAt', () => {
    const runningInitial = { startedAt: '2026-12-08T08:00', endedAt: '', running: true };
    expect(
      editTimeEntrySchema(runningInitial).safeParse({
        startedAt: '2026-12-08T08:30',
        endedAt: '',
        reason: 'Clock started early',
      }).success,
    ).toBe(true);
    expect(
      buildEditTimePayload(
        { startedAt: '2026-12-08T08:30', endedAt: '2026-12-08T09:00', reason: 'Clock started early' },
        runningInitial,
      ),
    ).toEqual({
      startedAt: '2026-12-08T00:30:00.000Z',
      reason: 'Clock started early',
    });
  });

  it('checks reason length for stop and remove dialogs', () => {
    expect(timeReasonOnlySchema.safeParse({ reason: '1234' }).success).toBe(false);
    expect(timeReasonOnlySchema.safeParse({ reason: '12345' }).success).toBe(true);
    expect(timeReasonOnlySchema.safeParse({ reason: 'x'.repeat(501) }).success).toBe(false);
  });
});

describe('classifyTimeError', () => {
  it('keeps 400s, OWN_ENTRY and TIME_OVERLAP in the dialog with the server message', () => {
    expect(classifyTimeError(apiErr(400, 'OUTSIDE_TICKET', 'Time must fall inside this ticket.'), 'fallback')).toEqual({
      action: 'inline',
      message: 'Time must fall inside this ticket.',
    });
    expect(classifyTimeError(apiErr(403, 'OWN_ENTRY', 'You cannot edit your own time entry.'), 'fallback')).toEqual({
      action: 'inline',
      message: 'You cannot edit your own time entry.',
    });
    expect(classifyTimeError(apiErr(409, 'TIME_OVERLAP', 'Overlaps another entry from 09:00 to 10:00.'), 'fallback')).toEqual({
      action: 'inline',
      message: 'Overlaps another entry from 09:00 to 10:00.',
    });
    expect(classifyTimeError(apiErr(403, undefined, 'Forbidden'), 'fallback')).toEqual({
      action: 'inline',
      message: DENIED_MESSAGE,
    });
  });

  it('closes the dialog and reloads for stale or locked state errors', () => {
    for (const [status, code, msg] of [
      [404, 'ENTRY_NOT_FOUND', 'That time entry was not found.'],
      [409, 'NOT_RUNNING', 'That clock is already stopped.'],
      [409, 'ENTRY_REMOVED', 'That time entry was already removed.'],
      [409, 'TICKET_LOCKED', 'This ticket is closed and locked.'],
    ] as const) {
      expect(classifyTimeError(apiErr(status, code, msg), 'fallback')).toEqual({
        action: 'closeAndReload',
        message: msg,
      });
    }
  });
});

describe('spec 0039 permission keys and auto-stop notification routing', () => {
  it('recognises ticket.time.manage and reports.labour.view in buildAbility', () => {
    const ability = buildAbility(['ticket.time.manage', 'reports.labour.view']);
    expect(ability.can('ticket.time.manage', 'Permission')).toBe(true);
    expect(ability.can('reports.labour.view', 'Permission')).toBe(true);
  });

  it('groups timelog.auto_stopped under Your work and links its ticket target to the repair page', () => {
    const groups = groupPreferences([
      {
        type: 'timelog.auto_stopped',
        label: 'Your clock stopped automatically',
        group: 'Your work',
        bell: true,
        bellLocked: 'none',
        email: false,
        emailDefault: false,
        push: { value: true, default: true },
        customized: false,
      },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].group).toBe('Your work');
    expect(targetPath({ type: 'REPAIR_TICKET', id: 'ticket-42' })).toBe('/repairs/ticket-42');
  });
});
