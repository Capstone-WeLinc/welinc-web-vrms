import type { HoldDetail, HoldShort, RepairTicket } from '../../../types';
import { formatIsoDate, formatMinutesSpan, formatNearDateTime } from '../../../lib/utils/format';
import { customDueToDate } from '../new-ticket/logic';

// Spec 0049: pure rules for holds on the web. The server checks every rule again; these only
// shape the form and the words. Times are Asia/Manila (Manila has no daylight saving).

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** AC-5: the expected date is at most 60 days after the hold's start. */
export const HOLD_MAX_DAYS = 60;
export const HOLD_NOTE_MAX = 500;
export const HOLD_REASON_MIN = 5;
export const HOLD_REASON_MAX = 500;
export const PART_NAME_MAX = 100;
export const PART_SUPPLIER_MAX = 100;
export const PART_QTY_MAX = 999;

/** `day` (YYYY-MM-DD, Manila) at `time` (HH:mm, Manila). */
function manilaAt(day: string, time: string) {
  return new Date(`${day}T${time}:00+08:00`);
}

/** The Manila day `days` after `now`'s Manila day. */
function manilaDayPlus(now: Date, days: number) {
  return formatIsoDate(new Date(manilaAt(formatIsoDate(now), '12:00').getTime() + days * DAY_MS));
}

export interface HoldQuickPick {
  label: string;
  at: Date;
}

/** AC-17: the two quick picks, Tomorrow 08:00 and In 3 days 08:00, Manila time. */
export function holdQuickPicks(now: Date): HoldQuickPick[] {
  return [
    { label: 'Tomorrow 08:00', at: manilaAt(manilaDayPlus(now, 1), '08:00') },
    { label: 'In 3 days 08:00', at: manilaAt(manilaDayPlus(now, 3), '08:00') },
  ];
}

/** AC-5: the date's error, or null. `start` is when the hold starts (now on the web). */
export function expectedAtError(expected: Date | null, start: Date): string | null {
  if (!expected || !Number.isFinite(expected.getTime())) return 'Pick when work can go on.';
  if (expected.getTime() <= start.getTime()) return 'Pick a time after now.';
  if (expected.getTime() - start.getTime() > HOLD_MAX_DAYS * DAY_MS) {
    return `Pick a date within ${HOLD_MAX_DAYS} days.`;
  }
  return null;
}

/** The picked Manila day and time as a date, or null when either is missing or invalid. */
export function holdDateFrom(value: { day: string; time: string }): Date | null {
  return customDueToDate(value.day, value.time.trim());
}

/** AC-5: a parts hold lists the missing parts; any other hold lists none. */
export function needsParts(code: string | null | undefined) {
  return code === 'parts';
}

/** AC-5: the note is required for Other. */
export function needsNote(code: string | null | undefined) {
  return code === 'other';
}

export interface HoldPartDraft {
  key: string;
  name: string;
  quantity: string;
  supplier: string;
  /** The Parts list value picked or named exactly (spec 0051, AC-13). */
  partId?: string;
}

/** AC-5: each row's error, or null; a parts hold needs at least one row. */
export function partRowError(row: HoldPartDraft): string | null {
  const name = row.name.trim();
  if (!name) return 'Name the part.';
  if (name.length > PART_NAME_MAX) return `At most ${PART_NAME_MAX} characters.`;
  const qty = Number(row.quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > PART_QTY_MAX) return `Quantity 1 to ${PART_QTY_MAX}.`;
  if (row.supplier.trim().length > PART_SUPPLIER_MAX) return `Supplier at most ${PART_SUPPLIER_MAX} characters.`;
  return null;
}

/** The body's parts: trimmed, the supplier left out when blank. */
export function partsPayload(rows: readonly HoldPartDraft[]) {
  return rows.map((row) => ({
    name: row.name.trim(),
    quantity: Number(row.quantity),
    ...(row.supplier.trim() && { supplier: row.supplier.trim() }),
    ...(row.partId && { partId: row.partId }),
  }));
}

/** AC-14: past its expected date, by `now`. */
export function holdIsLate(hold: Pick<HoldShort, 'expectedAt'>, now: number) {
  const expected = Date.parse(hold.expectedAt);
  return Number.isFinite(expected) && expected < now;
}

/** AC-14: "Parts late" for a parts hold, "Hold past its date" for any other. */
export function lateLabel(code: string | null | undefined) {
  return needsParts(code) ? 'Parts late' : 'Hold past its date';
}

/** Time on hold so far, "2 d 5 h". */
export function heldFor(startedAt: string, now: number) {
  const start = Date.parse(startedAt);
  return formatMinutesSpan(Number.isFinite(start) ? (now - start) / MINUTE_MS : 0);
}

/** AC-17: the banner's lines. The ticket page never uses a dot separator (spec 0024, AC-19). */
export function holdBannerText(hold: HoldDetail, now: Date) {
  return {
    title: `On hold, ${hold.reasonName}`,
    since: `Since ${formatNearDateTime(hold.startedAt, now)} (${heldFor(hold.startedAt, now.getTime())})`,
    back: `Back ${formatNearDateTime(hold.expectedAt, now)}`,
  };
}

/** The open hold in full, only on the single ticket answer. */
export function detailHold(ticket: Pick<RepairTicket, 'hold'>): HoldDetail | null {
  const hold = ticket.hold;
  return hold && 'id' in hold ? hold : null;
}

/**
 * AC-5 and AC-17: Put on hold shows on an In progress ticket for an approver, or for a mechanic
 * with ticket.work assigned to it. The server checks the garage rules again.
 */
export function canPutOnHold(
  ticket: Pick<RepairTicket, 'status' | 'hold' | 'can'>,
  options: { approver: boolean; assignedToMe: boolean },
) {
  if (ticket.status !== 'IN_PROGRESS' || ticket.hold) return false;
  return options.approver || (options.assignedToMe && ticket.can.work);
}

/** AC-18: one offered hold part line in the Add parts dialog. */
export interface HoldPartChoice {
  id: string;
  name: string;
  supplier: string | null;
  checked: boolean;
  dismissed: boolean;
  quantity: string;
  unitCost: string;
}

/** AC-18: every line ticked, prefilled with its name and quantity; the unit cost is to fill. */
export function holdPartChoices(lines: readonly { id: string; name: string; quantity: number; supplier: string | null }[]): HoldPartChoice[] {
  return lines.map((line) => ({
    id: line.id,
    name: line.name,
    supplier: line.supplier,
    checked: true,
    dismissed: false,
    quantity: String(line.quantity),
    unitCost: '',
  }));
}

/** AC-18: the same limits as the costs form. */
export function holdPartErrors({ checked, quantity, unitCost }: HoldPartChoice) {
  if (!checked) return {};
  return {
    quantity: /^[1-9]\d*$/.test(quantity.trim()) ? undefined : 'Enter a whole number of 1 or more.',
    unitCost: /^\d+(\.\d{1,2})?$/.test(unitCost.trim()) ? undefined : 'Enter the unit cost.',
  };
}

/** AC-18: ticked lines are added, dismissed ones dropped, the rest stay offered. */
export function holdPartsBody(choices: readonly HoldPartChoice[]) {
  return {
    lines: choices
      .filter((c) => c.checked)
      .map((c) => ({ holdPartId: c.id, unitCost: Number(c.unitCost.trim()), quantity: Number(c.quantity.trim()) })),
    dismiss: choices.filter((c) => !c.checked && c.dismissed).map((c) => c.id),
  };
}
