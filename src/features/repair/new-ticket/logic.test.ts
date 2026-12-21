import { describe, expect, it } from 'vitest';
import { computeDueAt } from '../lib/computeDueAt';
import {
  DRAFT_MAX_AGE_MS,
  clearNewTicketDraft,
  draftKeyForUser,
  loadNewTicketDraft,
  saveNewTicketDraft,
} from './draftStore';
import { attachLastOnTruck, buildNewTicketFixtures } from './testFixtures';
import {
  buildCreatePayload,
  comebackMechanicIds,
  computeShiftEndSummary,
  createEmptyIssue,
  createInitialFormState,
  customDueToDate,
  mechanicFreeFrom,
  pickBestFitMechanicId,
  rankAssignees,
  suggestedPriority,
  teamEarliestStart,
  tripDateTime,
  startingOdometer,
  validateNewTicket,
} from './logic';
import type { NewTicketAssignee } from './types';

// 2026-12-10 09:40 Asia/Manila
const NOW = new Date('2026-12-10T01:40:00.000Z');

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    keys: () => [...map.keys()],
  };
}

describe('new-ticket logic (spec 0048)', () => {
  it('parses BMS serviceDate + dispatchTime in Asia/Manila with null dispatchTime as 00:00', () => {
    const withTime = tripDateTime({ serviceDate: '2026-12-11', dispatchTime: '14:00' });
    expect(withTime?.toISOString()).toBe('2026-12-11T06:00:00.000Z');

    const noTime = tripDateTime({ serviceDate: '2026-12-11', dispatchTime: null });
    expect(noTime?.toISOString()).toBe('2026-12-10T16:00:00.000Z');
  });

  it('reads an unpadded BMS dispatch time', () => {
    expect(tripDateTime({ serviceDate: '2026-12-11', dispatchTime: '6:30' })?.toISOString()).toBe('2026-12-10T22:30:00.000Z');
    expect(tripDateTime({ serviceDate: '2026-12-11', dispatchTime: '06:30' })?.toISOString()).toBe('2026-12-10T22:30:00.000Z');
    expect(tripDateTime({ serviceDate: '2026-12-11', dispatchTime: '18:05' })?.toISOString()).toBe('2026-12-11T10:05:00.000Z');
  });

  it('picks the lowest priority due before the next BMS trip (AC-10)', () => {
    const settings = {
      priorityHours: { CRITICAL: 8, HIGH: 24, MEDIUM: 72, LOW: 168 },
      maxIssueHours: 2160,
    };
    const dues = {
      CRITICAL: new Date(computeDueAt({ priority: 'CRITICAL', issues: [], settings, now: NOW }).dueAt),
      HIGH: new Date(computeDueAt({ priority: 'HIGH', issues: [], settings, now: NOW }).dueAt),
      MEDIUM: new Date(computeDueAt({ priority: 'MEDIUM', issues: [], settings, now: NOW }).dueAt),
      LOW: new Date(computeDueAt({ priority: 'LOW', issues: [], settings, now: NOW }).dueAt),
    };

    // Trip Tomorrow 14:00 Manila -> High (Tomorrow 09:40) is lowest before trip
    const tripTomorrow14 = new Date('2026-12-11T06:00:00.000Z');
    expect(suggestedPriority(dues, tripTomorrow14)).toBe('HIGH');

    // No trip -> null
    expect(suggestedPriority(dues, null)).toBeNull();

    // Trip in 2 hours (before Critical 8h) -> null
    const tripTooSoon = new Date(NOW.getTime() + 2 * 3_600_000);
    expect(suggestedPriority(dues, tripTooSoon)).toBeNull();
  });

  it('computes Free from and earliest start across picked mechanics (AC-13)', () => {
    const due15 = '2026-12-10T07:00:00.000Z'; // Today 15:00 Manila
    const due16 = '2026-12-10T08:00:00.000Z'; // Today 16:00 Manila
    const pastDue = '2026-12-10T00:30:00.000Z'; // Already overdue

    const makeMech = (id: string, state: 'AVAILABLE' | 'ON_TICKET', dueAt: string | null): NewTicketAssignee => ({
      id,
      name: id,
      rightNow: { state, plate: state === 'ON_TICKET' ? 'NHT 8821' : null, repairNumber: null, dueAt },
      openJobs: [],
      fixes90: [],
      latestFixes: [],
      lastOnTruck: null,
    });

    const freeMech = makeMech('a', 'AVAILABLE', null);
    const busy15 = makeMech('b', 'ON_TICKET', due15);
    const busy16 = makeMech('c', 'ON_TICKET', due16);
    const busyOverdue = makeMech('d', 'ON_TICKET', pastDue);
    const busyNoDue = makeMech('e', 'ON_TICKET', null);

    expect(mechanicFreeFrom(freeMech, NOW).getTime()).toBe(NOW.getTime());
    expect(mechanicFreeFrom(busyOverdue, NOW).getTime()).toBe(NOW.getTime());
    expect(mechanicFreeFrom(busyNoDue, NOW).getTime()).toBe(NOW.getTime());
    expect(mechanicFreeFrom(busy15, NOW).toISOString()).toBe(due15);

    // No mechanic picked -> now
    expect(teamEarliestStart([], NOW).getTime()).toBe(NOW.getTime());
    // Two busy mechanics due 15:00 and 16:00 -> earliest start 15:00
    expect(teamEarliestStart([busy15, busy16], NOW).toISOString()).toBe(due15);
    // One free + one busy -> now
    expect(teamEarliestStart([freeMech, busy16], NOW).getTime()).toBe(NOW.getTime());
  });

  it('ranks mechanics and excludes the comeback mechanic from Best fit (AC-15)', () => {
    const bundle = buildNewTicketFixtures(NOW);
    const ncvSummary = bundle.summariesByVehicleId['veh-ncv-3390'];
    const marikina = attachLastOnTruck(bundle.assigneesByGarageId['g-marikina'], ncvSummary);
    const systems = ['cat-brakes', 'cat-electrical'];

    const ranked = rankAssignees(marikina, systems);
    // Available first: Isabel (6 fixes), Paolo (5 fixes), Dennis (3 fixes), then ON_TICKET: Carl (8 fixes), Juan (7 fixes)
    expect(ranked.map((m) => m.name)).toEqual([
      'Isabel Reyes',
      'Paolo Mendoza',
      'Dennis Ocampo',
      'Carl Santos',
      'Juan dela Cruz',
    ]);

    const comebacks = comebackMechanicIds(ncvSummary, systems);
    expect(comebacks.has('mech-ir')).toBe(true);
    // Isabel is top ranked, but she did the fix that came back, so Paolo is Best fit
    expect(pickBestFitMechanicId(ranked, comebacks)).toBe('mech-pm');
  });

  it('computes shift-end headline for morning, short window and after shift end (AC-16)', () => {
    // 09:40 Manila, shift ends 18:00 (8.33h left), 7h work -> Can start and finish today
    const morning = computeShiftEndSummary(18 * 60, NOW, 7);
    expect(morning.headline).toBe('Can start and finish today');
    expect(morning.shiftOver).toBe(false);

    // 15:30 Manila, shift ends 18:00 (2.5h left), 7h work -> Can start today
    const lateAfternoon = computeShiftEndSummary(18 * 60, new Date('2026-12-10T07:30:00.000Z'), 7);
    expect(lateAfternoon.headline).toBe('Can start today');

    // 19:00 Manila, shift ended 18:00 -> Shift over, starts tomorrow
    const evening = computeShiftEndSummary(18 * 60, new Date('2026-12-10T11:00:00.000Z'), 7);
    expect(evening.headline).toBe('Shift over, starts tomorrow');
    expect(evening.shiftOver).toBe(true);
  });

  it('persists, expires after 7 days and clears browser drafts per user (AC-18)', () => {
    const store = memoryStorage();
    const state = { ...createInitialFormState('g-marikina'), vehicleId: 'veh-ncv-3390' };

    expect(draftKeyForUser('user-42')).toBe('vrms:new-ticket-draft:user-42');
    saveNewTicketDraft('user-42', 2, state, NOW.getTime(), store);

    const loaded = loadNewTicketDraft('user-42', NOW.getTime() + 60_000, store);
    expect(loaded?.step).toBe(2);
    expect(loaded?.values.vehicleId).toBe('veh-ncv-3390');

    // Separate user sees nothing
    expect(loadNewTicketDraft('user-99', NOW.getTime() + 60_000, store)).toBeNull();

    // Past 7 days drops the draft automatically
    const expired = loadNewTicketDraft('user-42', NOW.getTime() + DRAFT_MAX_AGE_MS + 1, store);
    expect(expired).toBeNull();
    expect(store.keys()).toEqual([]);

    // Clear removes draft
    saveNewTicketDraft('user-42', 3, state, NOW.getTime(), store);
    clearNewTicketDraft('user-42', store);
    expect(loadNewTicketDraft('user-42', NOW.getTime(), store)).toBeNull();
  });

  it('validates step order for Create jump and builds create payload with optional dueAt (AC-17, AC-11, AC-22)', () => {
    const bundle = buildNewTicketFixtures(NOW);
    const ncv = bundle.trucks.find((t) => t.id === 'veh-ncv-3390')!;
    const ncvSummary = bundle.summariesByVehicleId[ncv.id];

    // Empty form jumps to step 1
    const empty = createInitialFormState('g-marikina');
    const vEmpty = validateNewTicket(empty, {
      truck: null,
      summary: null,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });
    expect(vEmpty.firstCreateError?.step).toBe(1);

    // Valid step 1 + valid step 2 + custom date -> valid, payload includes dueAt ISO
    const complete = {
      ...createInitialFormState('g-marikina'),
      vehicleId: ncv.id,
      odometerReading: '148310',
      driverId: 'drv-ar',
      driverLabel: 'Arnel Bautista',
      issues: [
        {
          ...createEmptyIssue(),
          description: 'Brakes squeal under load',
          knowledgeEntryId: 'kb-brake-pads',
          categoryId: 'cat-brakes',
          rootCause: 'Worn pads or shoes',
        },
      ],
      priority: 'MEDIUM' as const,
      dueMode: 'custom' as const,
      customDay: '2026-12-11',
      customTime: '12:00',
      mechanicIds: ['mech-pm'],
      mechanicsTouched: true,
    };

    const vComplete = validateNewTicket(complete, {
      truck: ncv,
      summary: ncvSummary,
      options: bundle.options,
      now: NOW,
      driverOptional: false,
    });
    expect(vComplete.firstCreateError).toBeNull();

    const payload = buildCreatePayload(complete, {
      truck: ncv,
      garageName: 'Marikina',
      options: bundle.options,
    });
    expect(payload.vehiclePlate).toBe('NCV 3390');
    expect(payload.dueAt).toBe(customDueToDate('2026-12-11', '12:00')?.toISOString());
    expect(payload.mechanics).toEqual([{ id: 'mech-pm' }]);

    // Priority mode omits dueAt so server owns the automatic due date
    const autoPayload = buildCreatePayload(
      { ...complete, dueMode: 'priority' },
      { truck: ncv, garageName: 'Marikina', options: bundle.options },
    );
    expect(autoPayload.dueAt).toBeUndefined();

    // Without ticket.assign, mechanics list is empty
    const noAssignPayload = buildCreatePayload(complete, {
      truck: ncv,
      garageName: 'Marikina',
      options: { ...bundle.options, canAssign: false },
    });
    expect(noAssignPayload.mechanics).toEqual([]);
  });
});

describe('startingOdometer', () => {
  it('fills an empty field, and replaces a referral reading VMMS has passed', () => {
    expect(startingOdometer('', 45_200)).toBe('45200');
    expect(startingOdometer('44000', 45_200, 44_000)).toBe('45200');
  });

  it('keeps what was typed, a referral reading that is not behind, and everything with no VMMS reading', () => {
    expect(startingOdometer('44100', 45_200, 44_000)).toBe('44100');
    expect(startingOdometer('46000', 45_200, 46_000)).toBe('46000');
    expect(startingOdometer('44000', 45_200)).toBe('44000');
    expect(startingOdometer('44000', null, 44_000)).toBe('44000');
  });
});
