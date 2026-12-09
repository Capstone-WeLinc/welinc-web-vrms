import { AxiosError } from 'axios';
import { describe, expect, it } from 'vitest';
import { ticket } from '../../../test/ticketFixture';
import type { RepairStatus } from '../../../types';
import {
  canMoveGarage,
  isCantMoveNow,
  movableGarages,
  MOVE_REASON_MAX,
  MOVE_REASON_MIN,
  moveGarageSchema,
  moveGarageToast,
} from './moveGarage';

const withAssign = (status: RepairStatus, assign = true) =>
  ticket({
    status,
    can: {
      work: false,
      administer: false,
      verify: false,
      editCosts: false,
      unlock: false,
      assign,
      edit: false,
      editChecklist: false,
      editDueDate: false,
    },
  });

describe('canMoveGarage (spec 0046, AC-17)', () => {
  it('allows Open, Assigned, In progress and On hold when ticket.can.assign is true', () => {
    expect(canMoveGarage(withAssign('OPEN'))).toBe(true);
    expect(canMoveGarage(withAssign('ASSIGNED'))).toBe(true);
    expect(canMoveGarage(withAssign('IN_PROGRESS'))).toBe(true);
    expect(canMoveGarage(withAssign('ON_HOLD'))).toBe(true);
  });

  it('hides the action when ticket.can.assign is false', () => {
    expect(canMoveGarage(withAssign('OPEN', false))).toBe(false);
    expect(canMoveGarage(withAssign('IN_PROGRESS', false))).toBe(false);
  });

  it('hides the action outside the four movable statuses', () => {
    expect(canMoveGarage(withAssign('FOR_VERIFICATION'))).toBe(false);
    expect(canMoveGarage(withAssign('OUTSOURCED'))).toBe(false);
    expect(canMoveGarage(withAssign('PENDING_APPROVAL'))).toBe(false);
    expect(canMoveGarage(withAssign('CLOSED'))).toBe(false);
    expect(canMoveGarage(withAssign('CANCELLED'))).toBe(false);
  });
});

describe('movableGarages', () => {
  const garages = [
    { id: 'g-1', name: 'Marikina' },
    { id: 'g-2', name: 'Pulilan' },
    { id: 'g-3', name: 'Quezon City' },
  ];

  it('drops the ticket’s own garage by id', () => {
    expect(movableGarages(garages, { garage: { id: 'g-2', name: 'Pulilan' }, garageLocation: 'Pulilan' })).toEqual([
      { id: 'g-1', name: 'Marikina' },
      { id: 'g-3', name: 'Quezon City' },
    ]);
  });

  it('falls back to garageLocation name when ticket.garage is absent', () => {
    expect(movableGarages(garages, { garageLocation: 'Marikina' })).toEqual([
      { id: 'g-2', name: 'Pulilan' },
      { id: 'g-3', name: 'Quezon City' },
    ]);
  });
});

describe('moveGarageSchema', () => {
  it('requires a garage and a trimmed reason between 5 and 500 characters', () => {
    expect(moveGarageSchema.safeParse({ garageId: '', reason: 'Truck is in Pulilan', keepMechanics: true }).success).toBe(false);
    expect(moveGarageSchema.safeParse({ garageId: 'g-2', reason: '   abcd   ', keepMechanics: true }).success).toBe(false);
    expect(
      moveGarageSchema.safeParse({ garageId: 'g-2', reason: 'a'.repeat(MOVE_REASON_MAX + 1), keepMechanics: false }).success,
    ).toBe(false);
    const ok = moveGarageSchema.safeParse({
      garageId: 'g-2',
      reason: `  ${'a'.repeat(MOVE_REASON_MIN)}  `,
      keepMechanics: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.reason).toBe('a'.repeat(MOVE_REASON_MIN));
  });
});

describe('moveGarageToast and isCantMoveNow', () => {
  it('formats the moved toast without extra punctuation', () => {
    expect(moveGarageToast('REP-20261210-0001', 'Marikina')).toBe('REP-20261210-0001 moved to Marikina');
  });

  it('detects 409 CANT_MOVE_NOW separately from stale conflicts', () => {
    const cantMove = new AxiosError('Conflict', undefined, undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: {} as never,
      data: { code: 'CANT_MOVE_NOW', message: 'Ticket cannot be moved in its current status.' },
    });
    const stale = new AxiosError('Conflict', undefined, undefined, undefined, {
      status: 409,
      statusText: 'Conflict',
      headers: {},
      config: {} as never,
      data: { code: 'STALE_TICKET' },
    });
    expect(isCantMoveNow(cantMove)).toBe(true);
    expect(isCantMoveNow(stale)).toBe(false);
  });
});
