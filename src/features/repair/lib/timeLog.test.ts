import { describe, expect, it } from 'vitest';
import type { TicketTimeLog } from '../../../types';
import {
  entryMarkLabels,
  entryRemovedLabel,
  formatEntrySpan,
  entryShownSeconds,
  formatLogged,
  groupEntriesByDay,
  hoursToSeconds,
  issueHoursBar,
  issueHoursLine,
  liveSeconds,
  myClockState,
  statusClockExtras,
} from './timeLog';

const sampleTimeLog: TicketTimeLog = {
  asOf: '2026-12-08T02:55:00.000Z',
  entries: [
    {
      id: 'entry-1',
      mechanicId: 'm-1',
      mechanicName: 'Mechanic A',
      startedAt: '2026-12-08T02:10:00.000Z',
      endedAt: null,
      seconds: 2700,
      startSource: 'WEB',
      endSource: null,
      endReason: null,
      marks: {
        web: true,
        offline: false,
        adjusted: false,
        backdated: false,
        autoStoppedAt: null,
        corrected: null,
        removed: null,
      },
    },
  ],
  totals: {
    allSeconds: 2700,
    perPerson: [
      {
        mechanicId: 'm-1',
        name: 'Mechanic A',
        isMe: true,
        seconds: 2700,
        running: true,
        runningSince: '2026-12-08T02:10:00.000Z',
        lastEndedAt: null,
      },
    ],
  },
  mineSeconds: 2700,
  myRunningEntryId: 'entry-1',
  can: { clock: true, manage: false },
};

describe('formatLogged', () => {
  it('writes hours and zero padded minutes', () => {
    expect(formatLogged(3900)).toBe('1 h 05 m');
    expect(formatLogged(15300)).toBe('4 h 15 m');
  });
  it('drops the empty part', () => {
    expect(formatLogged(2100)).toBe('35 m');
    expect(formatLogged(7200)).toBe('2 h');
    expect(formatLogged(0)).toBe('0 m');
  });
});

describe('hoursToSeconds', () => {
  it('converts decimal hours to whole seconds', () => {
    expect(hoursToSeconds(4.25)).toBe(15300);
    expect(hoursToSeconds(2.5)).toBe(9000);
    expect(hoursToSeconds(0)).toBe(0);
  });
});

describe('liveSeconds and myClockState', () => {
  it('adds browser elapsed time since loadedAt while running, without subtracting server timestamps', () => {
    expect(liveSeconds(2700, true, 1_000_000, 1_090_000)).toBe(2790);
    expect(liveSeconds(2700, false, 1_000_000, 1_090_000)).toBe(2700);
    expect(liveSeconds(2700, true, 1_000_000, 900_000)).toBe(2700);
  });

  it('returns null when timeLog is missing (older server) or can.clock is false', () => {
    expect(myClockState(undefined, 1_000_000, 1_060_000)).toBeNull();
    expect(myClockState({ ...sampleTimeLog, can: { clock: false, manage: false } }, 1_000_000, 1_060_000)).toBeNull();
  });

  it('derives running state, live seconds and runningSince for an assigned mechanic', () => {
    const state = myClockState(sampleTimeLog, 1_000_000, 1_120_000);
    expect(state).toEqual({
      running: true,
      runningEntryId: 'entry-1',
      seconds: 2820,
      runningSince: '2026-12-08T02:10:00.000Z',
    });
  });

  it('derives paused state when myRunningEntryId is null', () => {
    const paused: TicketTimeLog = {
      ...sampleTimeLog,
      myRunningEntryId: null,
      totals: {
        ...sampleTimeLog.totals,
        perPerson: [{ ...sampleTimeLog.totals.perPerson[0], running: false, runningSince: null, lastEndedAt: '2026-12-08T02:55:00.000Z' }],
      },
    };
    const state = myClockState(paused, 1_000_000, 1_120_000);
    expect(state).toEqual({
      running: false,
      runningEntryId: null,
      seconds: 2700,
      runningSince: null,
    });
  });
});

describe('statusClockExtras', () => {
  it('sends no new fields when the ticket has no timeLog', () => {
    expect(statusClockExtras(undefined)).toEqual({});
  });

  it('sends clockSource WEB when the ticket has a timeLog', () => {
    expect(statusClockExtras(sampleTimeLog)).toEqual({ clockSource: 'WEB' });
  });
});

describe('issueHoursBar and issueHoursLine', () => {
  it('returns null when verifyChecks carries no loggedHours (older server without time log)', () => {
    expect(issueHoursBar({ loggedHours: undefined, usualHours: undefined })).toBeNull();
    expect(issueHoursLine({ loggedHours: undefined, usualHours: undefined, enteredHours: undefined })).toBeNull();
  });

  it('draws no bar when usualHours is missing or zero, and omits usual and typed when absent', () => {
    expect(issueHoursBar({ loggedHours: 1.5, usualHours: null })).toBeNull();
    expect(issueHoursBar({ loggedHours: 1.5, usualHours: 0 })).toBeNull();
    expect(issueHoursLine({ loggedHours: 1.5, usualHours: null, enteredHours: null })).toBe('Logged 1 h 30 m');
    expect(issueHoursLine({ loggedHours: 1.5, usualHours: null, enteredHours: 2 })).toBe('Logged 1 h 30 m, typed 2 h');
  });

  it('scales bar against twice usualHours and formats Logged, usual, typed with commas', () => {
    expect(issueHoursBar({ loggedHours: 2.5, usualHours: 2.5 })).toEqual({ widthPercent: 50, over: false });
    expect(issueHoursBar({ loggedHours: 4.25, usualHours: 2.5 })).toEqual({ widthPercent: 85, over: true });
    expect(issueHoursLine({ loggedHours: 4.25, usualHours: 2.5, enteredHours: 4.25 })).toBe(
      'Logged 4 h 15 m, usual 2 h 30 m, typed 4 h 15 m',
    );
  });
});

describe('entries list helpers (Part 2)', () => {
  it('formats finished and running spans in Manila time', () => {
    const baseMarks = sampleTimeLog.entries[0].marks;
    // 02:55 UTC = 10:55 Manila; 03:58 UTC = 11:58 Manila
    expect(
      formatEntrySpan({
        startedAt: '2026-12-08T02:55:00.000Z',
        endedAt: '2026-12-08T03:58:00.000Z',
        marks: baseMarks,
      }),
    ).toBe('10:55 to 11:58');
    expect(
      formatEntrySpan({
        startedAt: '2026-12-08T02:55:00.000Z',
        endedAt: null,
        marks: baseMarks,
      }),
    ).toBe('10:55, running');
  });

  it('shows a finished entry as long as its clock times say', () => {
    const at = (startedAt: string, endedAt: string | null, seconds: number) =>
      formatLogged(entryShownSeconds({ startedAt, endedAt, seconds }));
    expect(at('2026-12-04T00:00:02.000Z', '2026-12-04T00:10:50.000Z', 648)).toBe('10 m');
    expect(at('2026-12-03T06:22:40.000Z', '2026-12-03T09:00:00.000Z', 9440)).toBe('2 h 38 m');
    expect(at('2026-12-04T00:00:02.000Z', null, 648)).toBe('11 m');
  });

  it('lists plain words for every mark and formats removed entries', () => {
    // 10:00 UTC = 18:00 Manila
    expect(
      entryMarkLabels({
        web: true,
        offline: true,
        adjusted: true,
        backdated: true,
        autoStoppedAt: '2026-12-08T10:00:00.000Z',
        corrected: { at: '2026-12-08T11:00:00.000Z', byName: 'Chief Mechanic' },
        removed: null,
      }),
    ).toEqual([
      'Web',
      'Offline',
      'Adjusted',
      'Added late',
      'Stopped by itself at 18:00',
      'Corrected by Chief Mechanic',
    ]);
    expect(
      entryRemovedLabel({
        ...sampleTimeLog.entries[0].marks,
        removed: { at: '2026-12-08T05:00:00.000Z', byName: 'Chief Mechanic', reason: 'Wrong truck clocked' },
      }),
    ).toBe('Removed by Chief Mechanic: Wrong truck clocked');
  });

  it('sorts entries newest first and groups them by Manila calendar day with readable dates', () => {
    const older = {
      ...sampleTimeLog.entries[0],
      id: 'e-old',
      startedAt: '2026-12-07T01:00:00.000Z',
      endedAt: '2026-12-07T02:00:00.000Z',
    };
    const middle = {
      ...sampleTimeLog.entries[0],
      id: 'e-mid',
      startedAt: '2026-12-08T01:00:00.000Z',
      endedAt: '2026-12-08T02:00:00.000Z',
    };
    const newest = {
      ...sampleTimeLog.entries[0],
      id: 'e-new',
      startedAt: '2026-12-08T03:00:00.000Z',
    };
    const groups = groupEntriesByDay([older, middle, newest]);
    expect(groups.map((g) => g.heading)).toEqual(['Dec 8, 2026', 'Dec 7, 2026']);
    expect(groups[0].entries.map((e) => e.id)).toEqual(['e-new', 'e-mid']);
    expect(groups[1].entries.map((e) => e.id)).toEqual(['e-old']);
  });
});
