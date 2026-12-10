import { describe, expect, it } from 'vitest';
import type { AuditChoices } from '../../../lib/api/auditApi';
import {
  DEFAULT_FILTERS,
  apiParams,
  categoryState,
  dayHeading,
  filterChips,
  manilaDateTimeSeconds,
  manilaDay,
  parseAddress,
  removeChip,
  resolveDates,
  takeLegacyAuditGarage,
  toParams,
  toggleCategory,
  toggleType,
  type AuditFilterState,
} from './auditQuery';

const filters = (patch: Partial<AuditFilterState>) => ({ ...DEFAULT_FILTERS, ...patch });
const roundTrip = (search: string) => toParams(parseAddress(new URLSearchParams(search))).toString();

const checklist = {
  category: 'CHECKLIST',
  label: 'Checklist',
  types: [
    { type: 'STEP_CHECKED', label: 'Step ticked' },
    { type: 'STEP_ADDED', label: 'Step added' },
  ],
};
const choices: AuditChoices = {
  people: [
    { id: 'u1', name: 'Juan dela Cruz', role: 'MECHANIC' },
    { id: 'u2', name: 'Pedro Santos', role: 'MECHANIC' },
  ],
  roles: ['MECHANIC'],
  trucks: [{ id: 't1', plate: 'NCV 3390', model: 'Isuzu Elf NKR' }],
  changes: [checklist],
  worthChecking: ['UNLOCK'],
  fields: [{ key: 'status', label: 'Status' }],
};

describe('address', () => {
  it('leaves the defaults out', () => {
    expect(roundTrip('')).toBe('');
    expect(roundTrip('period=7d&view=activity')).toBe('');
  });

  it('keeps filters, the tab and the open row', () => {
    const search =
      'period=custom&from=2026-11-02&to=2026-12-09&q=ncv&people=u1%2CBMS&change=COSTS%2CWORTH_CHECKING&reason=no&row=r1';
    expect(roundTrip(search)).toBe(search);
  });

  it('keeps old delivery links', () => {
    const search = 'view=deliveries&status=FAILED&target=VMMS&kind=REPAIR_EVENT';
    expect(roundTrip(search)).toBe(search);
  });

  it('falls back from a half or backwards custom range', () => {
    expect(roundTrip('period=custom&from=2026-12-08')).toBe('');
    expect(roundTrip('period=custom&from=2026-12-08&to=2026-12-01')).toBe('');
  });

  it('never carries the garage', () => {
    expect(roundTrip('garageId=g1')).toBe('');
    expect(apiParams(DEFAULT_FILTERS, '2026-12-08', 'g1').garageId).toBe('g1');
  });

  it('hands an old garageId link to the picker', () => {
    const garages = [{ id: 'g1', name: 'Marikina' }];
    expect(takeLegacyAuditGarage('?garageId=g1&q=ncv', garages)).toEqual({ garageId: 'g1', search: '?q=ncv' });
    expect(takeLegacyAuditGarage('?garageId=other', garages)).toEqual({ garageId: null, search: '' });
    expect(takeLegacyAuditGarage('?q=ncv', garages)).toBeNull();
  });
});

describe('Manila dates', () => {
  it('reads the day and time in Philippine time', () => {
    expect(manilaDay('2026-12-07T16:30:00Z')).toBe('2026-12-08');
    expect(manilaDateTimeSeconds('2026-12-07T16:00:00Z')).toBe('2026-12-08 00:00:00');
  });

  it('turns periods into from and an exclusive to', () => {
    expect(resolveDates(filters({ period: 'today' }), '2026-12-08')).toEqual({ from: '2026-12-08', to: '2026-12-09' });
    expect(resolveDates(filters({ period: 'yesterday' }), '2026-12-01')).toEqual({ from: '2026-11-30', to: '2026-12-01' });
    expect(resolveDates(DEFAULT_FILTERS, '2026-12-08')).toEqual({ from: '2026-12-02', to: '2026-12-09' });
    expect(resolveDates(filters({ period: '30d' }), '2026-12-08').from).toBe('2026-11-09');
  });

  it('names the day headings', () => {
    expect(dayHeading('2026-12-08', '2026-12-08')).toBe('Today, 2026-12-08');
    expect(dayHeading('2026-12-07', '2026-12-08')).toBe('Yesterday, 2026-12-07');
    expect(dayHeading('2026-12-03', '2026-12-08')).toBe('Thu, 2026-12-03');
  });
});

describe('chips', () => {
  const role = () => 'Mechanic';

  it('says nothing for search and dates', () => {
    expect(filterChips(filters({ q: 'ncv', period: 'today' }), choices, role)).toEqual([]);
  });

  it('words each filter in use', () => {
    const chips = filterChips(
      filters({
        people: ['u1', 'u2', 'BMS', 'gone'],
        change: ['CHECKLIST', 'WORTH_CHECKING'],
        role: 'MECHANIC',
        vehicleId: 't1',
        ticket: 'REP-2026',
        field: 'status',
        reason: 'yes',
      }),
      choices,
      role,
    );
    expect(chips.map((chip) => `${chip.label} ${chip.value}`)).toEqual([
      'Person Juan dela Cruz, Pedro Santos and 2 more',
      'Change Checklist and Worth checking',
      'Role Mechanic',
      'Truck NCV 3390',
      'Ticket REP-2026',
      'Field Status',
      'Reason Given',
    ]);
  });

  it('names a person missing from the choices', () => {
    expect(filterChips(filters({ people: ['gone'] }), choices, role)[0].value).toBe('Deleted user');
  });

  it('removes one filter', () => {
    expect(removeChip(filters({ people: ['u1'], role: 'MECHANIC' }), 'people')).toEqual(filters({ role: 'MECHANIC' }));
  });
});

describe('Change menu', () => {
  it('holds a whole category as its code', () => {
    expect(toggleCategory(['STEP_ADDED', 'UNLOCK'], checklist)).toEqual(['UNLOCK', 'CHECKLIST']);
    expect(toggleCategory(['CHECKLIST'], checklist)).toEqual([]);
  });

  it('splits a category when one kind is unticked, and joins it back', () => {
    const split = toggleType(['CHECKLIST'], checklist, 'STEP_ADDED');
    expect(split).toEqual(['STEP_CHECKED']);
    expect(categoryState(split, checklist)).toBe('some');
    expect(toggleType(split, checklist, 'STEP_ADDED')).toEqual(['CHECKLIST']);
  });

  it('leaves Worth checking on its own', () => {
    expect(toggleCategory(['WORTH_CHECKING'], checklist)).toEqual(['WORTH_CHECKING', 'CHECKLIST']);
  });
});
