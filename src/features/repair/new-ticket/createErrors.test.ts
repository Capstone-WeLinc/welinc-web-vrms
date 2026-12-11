import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { CREATE_FAILED, toCreateProblem } from './createErrors';
import { buildCreatePayload, createEmptyIssue, createInitialFormState } from './logic';
import { buildNewTicketFixtures } from './testFixtures';

// covers: spec 0048 AC-9, AC-22, AC-23, AC-24 (what create sends, and which step each refusal lands on)

function refusal(status: number, data: Record<string, unknown>) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', undefined, config, {}, { status, statusText: '', headers: {}, config, data });
}

describe('toCreateProblem', () => {
  it.each([
    [400, 'DUE_DATE_OUT_OF_RANGE', 3],
    [400, 'MECHANIC_NOT_ASSIGNABLE', 3],
    [403, 'OTHER_GARAGE', 1],
    [404, 'REFERRAL_NOT_FOUND', 1],
    [409, 'REFERRAL_ALREADY_DECIDED', 1],
    [422, 'VEHICLE_NOT_IN_VMMS', 1],
    [409, 'RETIREMENT_PENDING', 1],
  ])('puts %i %s on step %i', (status, code, step) => {
    expect(toCreateProblem(refusal(status, { code, message: 'Refused.' }))).toMatchObject({ step, message: 'Refused.' });
  });

  it('puts a 403 with no code on step 3 and flags it for a re-read of the rights', () => {
    const problem = toCreateProblem(refusal(403, { message: 'You do not have permission to do that.' }));
    expect(problem).toMatchObject({ step: 3, denied: true });
  });

  it('asks for the jump confirmation, and puts the other odometer refusals on step 1', () => {
    expect(toCreateProblem(refusal(400, { code: 'ODOMETER_JUMP_UNCONFIRMED', message: 'Far.' }))).toMatchObject({
      step: 1,
      jump: true,
    });
    const low = toCreateProblem(refusal(400, { code: 'ODOMETER_BELOW_LAST', message: 'Too low.' }));
    expect(low).toMatchObject({ step: 1, message: 'Too low.' });
    expect(low.jump).toBeUndefined();
  });

  it('carries the open ticket and the existing driver', () => {
    const ticket = { id: 't1', repairNumber: 'REP-1' };
    expect(toCreateProblem(refusal(409, { code: 'OPEN_TICKET_EXISTS', message: 'Open.', ticket }))).toMatchObject({
      step: 1,
      ticket,
    });
    const driver = { id: 'd1', name: 'Arnel Bautista' };
    expect(toCreateProblem(refusal(409, { code: 'DRIVER_EXISTS', message: 'x', driver }))).toMatchObject({
      step: 1,
      driver,
    });
  });

  it('reads the step from a refusal with no code', () => {
    const at = (message: string) => toCreateProblem(refusal(400, { message })).step;
    expect(at('A chosen system is no longer available. Pick another one.')).toBe(2);
    expect(at('A chosen common issue is no longer available. Pick another one, or choose Other.')).toBe(2);
    expect(at('Choose a corporation.')).toBe(3);
    expect(at('Choose or add a driver.')).toBe(1);
  });

  it('says it could not create when nothing usable came back', () => {
    expect(toCreateProblem(new Error('offline'))).toMatchObject({ step: 3, message: CREATE_FAILED });
    expect(toCreateProblem(refusal(500, { message: 'boom' }))).toMatchObject({ message: CREATE_FAILED });
  });
});

describe('buildCreatePayload', () => {
  const bundle = buildNewTicketFixtures(new Date('2026-12-10T01:40:00.000Z'));
  const truck = bundle.trucks[0];
  const issue = { ...createEmptyIssue(), categoryId: 'cat-brakes', rootCause: 'Worn', description: ' Squeal ' };
  const values = {
    ...createInitialFormState('g-marikina'),
    odometerReading: '150000',
    driverId: 'drv-ar',
    issues: [issue],
    mechanicIds: ['mech-ir'],
  };
  const ctx = { truck, garageName: 'Marikina', options: bundle.options };

  it('sends a custom due date as ISO, mechanics, offers and the referral, and none of them unasked', () => {
    const offers = [{ entryId: 'kb-brake-pads', rank: 1, source: 'WORD_SEARCH' as const, surface: 'AI_TYPING' as const }];
    const custom = buildCreatePayload(
      { ...values, dueMode: 'custom', customDay: '2026-12-14', customTime: '09:00' },
      { ...ctx, referralId: 'r1', confirmOdometerJump: true, offers: new Map([[issue.id, offers]]) },
    );
    expect(custom).toMatchObject({
      vehiclePlate: truck.plateNumber,
      garageLocation: 'Marikina',
      odometerReading: 150000,
      driverId: 'drv-ar',
      referralId: 'r1',
      confirmOdometerJump: true,
      dueAt: '2026-12-14T01:00:00.000Z',
      mechanics: [{ id: 'mech-ir' }],
      issues: [{ categoryId: 'cat-brakes', rootCause: 'Worn', description: 'Squeal', offers }],
    });

    const plain = buildCreatePayload(values, ctx);
    expect(plain).not.toHaveProperty('dueAt');
    expect(plain).not.toHaveProperty('referralId');
    expect(plain.issues[0]).not.toHaveProperty('offers');
  });

  it('drops the due date and the mechanics without the rights', () => {
    const payload = buildCreatePayload(
      { ...values, dueMode: 'custom', customDay: '2026-12-14', customTime: '09:00' },
      { ...ctx, options: { ...bundle.options, canSetDueDate: false, canAssign: false } },
    );
    expect(payload).not.toHaveProperty('dueAt');
    expect(payload.mechanics).toEqual([]);
  });
});
