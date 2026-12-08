import { isAxiosError } from 'axios';
import { z } from 'zod';
import { getApiErrorCode, getApiErrorMessage } from '../../../lib/api/errors';
import type { AddTimeEntryPayload, EditTimeEntryPayload } from '../../../lib/api/repairApi';
import { dayKey, formatClockTime } from '../../../lib/utils/format';
import type { MechanicAssignment, RepairTicket, TicketTimeEntry, TicketTimeLog } from '../../../types';
import { EDIT_REASON_MAX, EDIT_REASON_MIN, ticketEditable } from './ticketEdits';

// Spec 0039, AC-27 to AC-29: pure rules behind the chief's time entry controls on the web ticket.

export const TIME_REASON_MIN = EDIT_REASON_MIN;
export const TIME_REASON_MAX = EDIT_REASON_MAX;

export type TimeEntryAction = 'edit' | 'stop' | 'remove';

const LOCAL_INPUT_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/;
const MANILA_OFFSET = '+08:00';

/**
 * Formats an ISO instant as a `datetime-local` value (`YYYY-MM-DDTHH:mm`) in Asia/Manila wall
 * time, whatever the browser's time zone. Empty string when missing or invalid.
 */
export function toManilaInput(iso: string | null | undefined): string {
  if (!iso || !Number.isFinite(Date.parse(iso))) return '';
  return `${dayKey(iso)}T${formatClockTime(iso)}`;
}

/**
 * Parses a `datetime-local` value (`YYYY-MM-DDTHH:mm`) as Asia/Manila (+08:00) wall time into a
 * UTC ISO instant, whatever the browser's time zone. Null when empty or not a real calendar date.
 */
export function manilaInputToIso(value: string): string | null {
  const match = LOCAL_INPUT_PATTERN.exec(value.trim());
  if (!match) return null;
  const [, datePart, timePart, secondsPart] = match;
  const iso = `${datePart}T${timePart}:${secondsPart ?? '00'}${MANILA_OFFSET}`;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const parsed = new Date(ms).toISOString();
  // Reject rolled-over dates such as 2026-02-31
  if (dayKey(parsed) !== datePart || formatClockTime(parsed) !== timePart) return null;
  return parsed;
}

/** The viewer's own mechanic id from `totals.perPerson`, or null when the viewer has no row. */
export function viewerMechanicId(timeLog: Pick<TicketTimeLog, 'totals'>): string | null {
  return timeLog.totals.perPerson.find((person) => person.isMe)?.mechanicId ?? null;
}

/**
 * AC-27 and AC-29: chief time controls show when the caller holds `ticket.time.manage` and the
 * ticket is open (or unlocked), never in read-only mode.
 */
export function canManageTimeEntries(
  timeLog: Pick<TicketTimeLog, 'can'>,
  ticket: Pick<RepairTicket, 'status' | 'isUnlocked'> | undefined,
  readOnly = false,
): boolean {
  if (readOnly || !timeLog.can.manage || !ticket) return false;
  return ticketEditable(ticket);
}

/** The ticket's assigned mechanics except the viewer (AC-28: nobody adds time for themselves). */
export function pickableMechanicsForTime(
  mechanics: readonly MechanicAssignment[] | undefined,
  myMechanicId: string | null,
): MechanicAssignment[] {
  return (mechanics ?? []).filter((mechanic) => mechanic.id !== myMechanicId);
}

/**
 * Which menu actions one time entry gets: none when the viewer can't manage, the entry is already
 * removed, or it belongs to the viewer. Otherwise Change times, Stop clock (running only), Remove.
 */
export function entryActions(
  entry: Pick<TicketTimeEntry, 'mechanicId' | 'endedAt' | 'marks'>,
  options: { canManage: boolean; myMechanicId: string | null },
): TimeEntryAction[] {
  if (!options.canManage) return [];
  if (entry.marks.removed !== null) return [];
  if (options.myMechanicId !== null && entry.mechanicId === options.myMechanicId) return [];
  return entry.endedAt === null ? ['edit', 'stop', 'remove'] : ['edit', 'remove'];
}

export const timeReasonSchema = z
  .string()
  .trim()
  .min(TIME_REASON_MIN, `Say why, in ${TIME_REASON_MIN} to ${TIME_REASON_MAX} characters.`)
  .max(TIME_REASON_MAX, `Say why, in ${TIME_REASON_MIN} to ${TIME_REASON_MAX} characters.`);

export const timeReasonOnlySchema = z.object({ reason: timeReasonSchema });
export type TimeReasonOnlyValues = z.infer<typeof timeReasonOnlySchema>;

export const addTimeEntrySchema = z
  .object({
    mechanicId: z.string().min(1, 'Choose a mechanic.'),
    startedAt: z.string(),
    endedAt: z.string(),
    reason: timeReasonSchema,
  })
  .superRefine((values, ctx) => {
    const startIso = manilaInputToIso(values.startedAt);
    const endIso = manilaInputToIso(values.endedAt);
    if (!startIso) {
      ctx.addIssue({ code: 'custom', path: ['startedAt'], message: 'Enter a start date and time.' });
    }
    if (!endIso) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'Enter an end date and time.' });
    }
    if (startIso && endIso && Date.parse(endIso) <= Date.parse(startIso)) {
      ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'End must be after start.' });
    }
  });
export type AddTimeEntryValues = z.infer<typeof addTimeEntrySchema>;

export interface EditTimeInitial {
  startedAt: string;
  endedAt: string;
  running: boolean;
  /** Original full-precision timestamps so untouched fields keep their seconds during validation. */
  rawStartedAt?: string;
  rawEndedAt?: string | null;
}

export function editTimeEntrySchema(initial: EditTimeInitial) {
  return z
    .object({
      startedAt: z.string(),
      endedAt: z.string(),
      reason: timeReasonSchema,
    })
    .superRefine((values, ctx) => {
      const startIso = manilaInputToIso(values.startedAt);
      if (!startIso) {
        ctx.addIssue({ code: 'custom', path: ['startedAt'], message: 'Enter a start date and time.' });
      }
      if (initial.running) return;
      const endIso = manilaInputToIso(values.endedAt);
      if (!endIso) {
        ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'Enter an end date and time.' });
        return;
      }
      if (!startIso) return;
      const startMs =
        values.startedAt === initial.startedAt && initial.rawStartedAt
          ? Date.parse(initial.rawStartedAt)
          : Date.parse(startIso);
      const endMs =
        values.endedAt === initial.endedAt && initial.rawEndedAt
          ? Date.parse(initial.rawEndedAt)
          : Date.parse(endIso);
      if (endMs <= startMs) {
        ctx.addIssue({ code: 'custom', path: ['endedAt'], message: 'End must be after start.' });
      }
    });
}
export type EditTimeEntryValues = z.infer<ReturnType<typeof editTimeEntrySchema>>;

/** Builds the POST body for a missed entry, converting Manila wall time inputs to UTC ISO. */
export function buildAddTimePayload(values: AddTimeEntryValues): AddTimeEntryPayload {
  const startedAt = manilaInputToIso(values.startedAt);
  const endedAt = manilaInputToIso(values.endedAt);
  if (!startedAt || !endedAt) {
    throw new Error('Start and end must be valid Manila times.');
  }
  return {
    mechanicId: values.mechanicId,
    startedAt,
    endedAt,
    reason: values.reason.trim(),
  };
}

/**
 * Builds the PATCH body for a time change: sends ONLY fields whose minute-level input changed from
 * how the dialog opened (an untouched input must never overwrite seconds). Null when nothing changed.
 */
export function buildEditTimePayload(
  values: EditTimeEntryValues,
  initial: Pick<EditTimeInitial, 'startedAt' | 'endedAt' | 'running'>,
): EditTimeEntryPayload | null {
  const startChanged = values.startedAt !== initial.startedAt;
  const endChanged = !initial.running && values.endedAt !== initial.endedAt;
  if (!startChanged && !endChanged) return null;

  const payload: EditTimeEntryPayload = { reason: values.reason.trim() };
  if (startChanged) {
    const iso = manilaInputToIso(values.startedAt);
    if (!iso) return null;
    payload.startedAt = iso;
  }
  if (endChanged) {
    const iso = manilaInputToIso(values.endedAt);
    if (!iso) return null;
    payload.endedAt = iso;
  }
  return payload;
}

const CLOSE_AND_RELOAD_CODES = new Set(['ENTRY_NOT_FOUND', 'NOT_RUNNING', 'ENTRY_REMOVED', 'TICKET_LOCKED']);

function readServerMessage(err: unknown): string | null {
  if (!isAxiosError<{ message?: string | string[] }>(err)) return null;
  const message = err.response?.data?.message;
  if (Array.isArray(message)) return message.join(', ') || null;
  return typeof message === 'string' && message.trim() ? message : null;
}

/**
 * Classifies an error from any chief time correction endpoint:
 * - 400s, 403 `OWN_ENTRY` and 409 `TIME_OVERLAP` stay in the dialog with the server's own message.
 * - `ENTRY_NOT_FOUND`, `NOT_RUNNING`, `ENTRY_REMOVED` and `TICKET_LOCKED` close the dialog, toast
 *   the server's message and reload the ticket.
 */
export function classifyTimeError(
  err: unknown,
  fallback: string,
): { action: 'inline' | 'closeAndReload'; message: string } {
  const code = getApiErrorCode(err);
  if (code === 'OWN_ENTRY') {
    return {
      action: 'inline',
      message: readServerMessage(err) ?? 'You can’t change your own time entries.',
    };
  }
  const message = getApiErrorMessage(err, fallback);
  if (code && CLOSE_AND_RELOAD_CODES.has(code)) {
    return { action: 'closeAndReload', message };
  }
  return { action: 'inline', message };
}
