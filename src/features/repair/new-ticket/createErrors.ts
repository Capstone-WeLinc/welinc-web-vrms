import {
  getApiErrorCode,
  getApiErrorMessage,
  getApiErrorStatus,
  getDriverExists,
  getOdometerProblem,
  getOpenTicketExists,
} from '../../../lib/api/errors';
import type { NewTicketStep } from './types';

// Spec 0048, AC-22: each server refusal shows on the step that can fix it.

export const CREATE_FAILED = 'Couldn’t create the ticket. Check your connection and try again.';

export interface CreateProblem {
  step: NewTicketStep;
  message: string;
  /** The server wants the odometer jump confirmed (spec 0016, AC-7). */
  jump?: boolean;
  /** A 403 with no code: the caller re-reads the options to see which right went. */
  denied?: boolean;
  ticket?: { id: string; repairNumber: string };
  driver?: { id: string; name: string };
}

const STEP_BY_CODE: Record<string, NewTicketStep> = {
  OTHER_GARAGE: 1,
  TRUCK_NOT_IN_VMMS: 1,
  VEHICLE_NOT_IN_VMMS: 1,
  TRUCK_INACTIVE: 1,
  RETIREMENT_PENDING: 1,
  REFERRAL_NOT_FOUND: 1,
  REFERRAL_VEHICLE_MISMATCH: 1,
  REFERRAL_ALREADY_DECIDED: 1,
  DUE_DATE_OUT_OF_RANGE: 3,
  MECHANIC_NOT_ASSIGNABLE: 3,
};

/** The refusals with no code, told apart by what the server says. */
function stepForMessage(message: string): NewTicketStep {
  if (/system|common issue|knowledge|root cause|issues/i.test(message)) return 2;
  if (/corporation|account type|mechanic|due/i.test(message)) return 3;
  return 1;
}

export function toCreateProblem(err: unknown): CreateProblem {
  const odometer = getOdometerProblem(err);
  if (odometer) {
    return { step: 1, message: odometer.message, ...(odometer.code === 'ODOMETER_JUMP_UNCONFIRMED' && { jump: true }) };
  }
  const openTicket = getOpenTicketExists(err);
  if (openTicket) return { step: 1, message: openTicket.message, ticket: openTicket.ticket };
  const driver = getDriverExists(err);
  if (driver) return { step: 1, message: `A driver with this license exists: ${driver.name}.`, driver };

  const status = getApiErrorStatus(err);
  const code = getApiErrorCode(err);
  const serverMessage = getApiErrorMessage(err, '');
  const message = serverMessage || CREATE_FAILED;
  if (code && code in STEP_BY_CODE) return { step: STEP_BY_CODE[code], message };
  if (status === 403) return { step: 3, message, denied: true };
  // No answer, or a server fault: nothing to fix on a step, so stay where Create is
  if (!status || status >= 500) return { step: 3, message: CREATE_FAILED };
  return { step: stepForMessage(message), message };
}
