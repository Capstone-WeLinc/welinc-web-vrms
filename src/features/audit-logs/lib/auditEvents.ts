import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  ClipboardCheck,
  Clock,
  ClockAlert,
  ClockPlus,
  FilePlus2,
  FileX2,
  Images,
  ListPlus,
  ListX,
  ListChecks,
  ListRestart,
  ArrowUpDown,
  ListMinus,
  Lock,
  PencilLine,
  LockOpen,
  Paperclip,
  UserMinus,
  UserPlus,
  PhilippinePeso,
  Warehouse,
  type LucideIcon,
  Inbox,
  Undo2,
  RotateCw,
  CircleSlash,
  FastForward,
  CircleCheck,
  CircleX,
  Shuffle,
  Store,
  FileText,
  Stamp,
  TimerOff,
  Trash2,
} from 'lucide-react';
import { ALL_TIME, type DateRangeValue } from '../../../components/shared/date-range/dateRange';
import { PRIORITY_MAP } from '../../../components/shared/priorityStyles';
import { dayKey, formatClockTime, formatDateTime, formatPeso, formatShortDate } from '../../../lib/utils/format';
import type { AuditChange, AuditEvent } from '../../../types';

// Spec 0003, AC-10 to AC-12, on the spec 0010 shape: one event with its list of changes.

export type EventTypeFilter =
  | 'all'
  | 'CREATED'
  | 'STATUS_CHANGE'
  | 'COST_UPDATE'
  | 'UNLOCK'
  | 'GARAGE_CHANGE'
  | 'TICKET_EDITED'
  | 'ISSUE_ADDED'
  | 'ISSUE_EDITED'
  | 'ISSUE_REMOVED'
  | 'REPORTS';

export const TYPE_CHIPS: { value: EventTypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'CREATED', label: 'Created' },
  { value: 'STATUS_CHANGE', label: 'Status' },
  { value: 'COST_UPDATE', label: 'Costs' },
  { value: 'UNLOCK', label: 'Unlocks' },
  { value: 'GARAGE_CHANGE', label: 'Garage' },
  // Spec 0019, AC-19b
  { value: 'TICKET_EDITED', label: 'Edits' },
  { value: 'ISSUE_ADDED', label: 'Issue added' },
  { value: 'ISSUE_EDITED', label: 'Issue edited' },
  { value: 'ISSUE_REMOVED', label: 'Issue removed' },
  { value: 'REPORTS', label: 'Reports' },
];

export type AuditFilterValues = {
  type: EventTypeFilter;
  /** A VRMS user id from the actors list, or 'all'. */
  actorId: string;
  range: DateRangeValue;
  repairNumber: string;
};

export const DEFAULT_AUDIT_FILTERS: AuditFilterValues = {
  type: 'all',
  actorId: 'all',
  range: ALL_TIME,
  repairNumber: '',
};

export const AUDIT_PAGE_SIZE = 50;

export function hasActiveAuditFilters(filters: AuditFilterValues) {
  return (
    filters.type !== 'all' ||
    filters.actorId !== 'all' ||
    filters.range.preset !== 'all' ||
    filters.repairNumber.trim() !== ''
  );
}

type EventStyle = { icon: LucideIcon; tone: string };

// Token tints only. Gold is a fill with dark text, never text on white.
const EVENT_STYLES: Record<string, EventStyle> = {
  CREATED: { icon: FilePlus2, tone: 'bg-primary/10 text-primary' },
  STATUS_CHANGE: { icon: ArrowLeftRight, tone: 'bg-primary/10 text-primary' },
  // Spec 0033, AC-4: gold, so an override never reads like a normal move
  STATUS_OVERRIDE: { icon: Shuffle, tone: 'bg-priority-high-bg text-highlight-foreground' },
  COST_UPDATE: { icon: PhilippinePeso, tone: 'bg-success/10 text-success' },
  UNLOCK: { icon: LockOpen, tone: 'bg-priority-high-bg text-highlight-foreground' },
  GARAGE_CHANGE: { icon: Warehouse, tone: 'bg-muted text-muted-strong' },
  KNOWLEDGE_LINK: { icon: BookOpen, tone: 'bg-primary/10 text-primary' },
  // Spec 0035, child 0002: a verifier's check of one issue
  ISSUE_REVIEWED: { icon: ClipboardCheck, tone: 'bg-primary/10 text-primary' },
  MECHANIC_UNASSIGNED: { icon: UserMinus, tone: 'bg-muted text-muted-strong' },
  MECHANIC_GARAGE_CHANGED: { icon: ArrowLeftRight, tone: 'bg-muted text-muted-strong' },
  PERSON_GARAGES_CHANGED: { icon: Warehouse, tone: 'bg-muted text-muted-strong' },
  MECHANIC_ASSIGNED: { icon: UserPlus, tone: 'bg-primary/10 text-primary' },
  ATTACHMENT_ADDED: { icon: Paperclip, tone: 'bg-primary/10 text-primary' },
  ATTACHMENT_REMOVED: { icon: FileX2, tone: 'bg-muted text-muted-strong' },
  ATTACHMENT_MOVED: { icon: Images, tone: 'bg-primary/10 text-primary' },
  TICKET_EDITED: { icon: PencilLine, tone: 'bg-primary/10 text-primary' },
  ISSUE_ADDED: { icon: ListPlus, tone: 'bg-primary/10 text-primary' },
  ISSUE_EDITED: { icon: PencilLine, tone: 'bg-primary/10 text-primary' },
  ISSUE_REMOVED: { icon: ListX, tone: 'bg-muted text-muted-strong' },
  // Spec 0021, AC-15
  LOCKED: { icon: Lock, tone: 'bg-muted text-muted-strong' },
  STEP_CHECKED: { icon: ListChecks, tone: 'bg-success/10 text-success' },
  STEP_UNCHECKED: { icon: ListRestart, tone: 'bg-muted text-muted-strong' },
  // Spec 0023, AC-10
  STEP_ADDED: { icon: ListPlus, tone: 'bg-primary/10 text-primary' },
  STEP_REMOVED: { icon: ListMinus, tone: 'bg-muted text-muted-strong' },
  STEP_EDITED: { icon: PencilLine, tone: 'bg-primary/10 text-primary' },
  STEP_MOVED: { icon: ArrowUpDown, tone: 'bg-primary/10 text-primary' },
  // Spec 0039, AC-17 and AC-27: time log auto-stop and chief corrections (CHECKLIST category)
  TIME_AUTO_STOPPED: { icon: ClockAlert, tone: 'bg-priority-high-bg text-highlight-foreground' },
  TIME_STOPPED: { icon: TimerOff, tone: 'bg-muted text-muted-strong' },
  TIME_CORRECTED: { icon: Clock, tone: 'bg-primary/10 text-primary' },
  TIME_ADDED: { icon: ClockPlus, tone: 'bg-primary/10 text-primary' },
  TIME_REMOVED: { icon: Trash2, tone: 'bg-muted text-muted-strong' },
  // Spec 0029, AC-8
  REFERRAL_OPENED_TICKET: { icon: Inbox, tone: 'bg-primary/10 text-primary' },
  // Spec 0029, AC-9, AC-10 and AC-22
  REFERRAL_ADDED: { icon: Inbox, tone: 'bg-primary/10 text-primary' },
  REFERRAL_REJECTED: { icon: Undo2, tone: 'bg-muted text-muted-strong' },
  DELIVERY_RETRIED: { icon: RotateCw, tone: 'bg-primary/10 text-primary' },
  DELIVERY_DISMISSED: { icon: CircleSlash, tone: 'bg-muted text-muted-strong' },
  // Spec 0029 (child 0003), AC-18 and AC-19: BMS expedite requests and their answers
  EXPEDITE_REQUESTED: { icon: FastForward, tone: 'bg-priority-high-bg text-highlight-foreground' },
  EXPEDITE_ACCEPTED: { icon: CircleCheck, tone: 'bg-success/10 text-success' },
  EXPEDITE_DECLINED: { icon: CircleX, tone: 'bg-muted text-muted-strong' },
  // Spec 0034, AC-12: transfer requests
  TRANSFER_REQUESTED: { icon: ArrowLeftRight, tone: 'bg-priority-high-bg text-highlight-foreground' },
  TRANSFER_APPROVED: { icon: CircleCheck, tone: 'bg-success/10 text-success' },
  TRANSFER_DECLINED: { icon: CircleX, tone: 'bg-muted text-muted-strong' },
  TRANSFER_CANCELLED: { icon: Undo2, tone: 'bg-muted text-muted-strong' },
  // Spec 0038, AC-5: outside shop jobs
  OUTSOURCE_SENT: { icon: Store, tone: 'bg-primary/10 text-primary' },
  JOB_ORDER_CREATED: { icon: FileText, tone: 'bg-muted text-muted-strong' },
  OUTSOURCE_CLOSE_SUBMITTED: { icon: CircleCheck, tone: 'bg-primary/10 text-primary' },
  OUTSOURCE_APPROVED: { icon: Stamp, tone: 'bg-success/10 text-success' },
  OUTSOURCE_RETURNED: { icon: Undo2, tone: 'bg-priority-high-bg text-highlight-foreground' },
  OUTSOURCE_BROUGHT_BACK: { icon: Warehouse, tone: 'bg-muted text-muted-strong' },
};

export function eventStyle(type: string): EventStyle {
  // Own keys only: a type like "constructor" must not find an inherited member
  const own = Object.prototype.hasOwnProperty.call(EVENT_STYLES, type);
  return (own && EVENT_STYLES[type]) || { icon: Activity, tone: 'bg-muted text-muted-strong' };
}

/** The actor's name, else their email; null means "no actor" wording. */
export function actorLabel(event: Pick<AuditEvent, 'actor'>) {
  return event.actor?.name || event.actor?.email || null;
}

/**
 * The wording of each event type, shared by the sentence in `AuditEventItem` and the one line text
 * the ticket page's folded Activity card shows (spec 0024, AC-15). `verb` and `tail` go around the
 * ticket with an actor; `passive` is the text before and after the ticket without one.
 */
export type EventPhrase = { verb: string; tail?: string; passive: [string, string] };

const EVENT_PHRASES: Record<string, EventPhrase> = {
  CREATED: { verb: 'created', passive: ['', ' was created'] },
  STATUS_CHANGE: { verb: 'changed the status of', passive: ['The status of ', ' was changed'] },
  // Spec 0033, AC-4: "Status overridden"
  STATUS_OVERRIDE: { verb: 'overrode the status of', passive: ['The status of ', ' was overridden'] },
  COST_UPDATE: { verb: 'updated the costs of', passive: ['The costs of ', ' were updated'] },
  UNLOCK: { verb: 'unlocked', passive: ['', ' was unlocked'] },
  GARAGE_CHANGE: { verb: 'moved', tail: ' to a different garage', passive: ['', ' was moved to a different garage'] },
  KNOWLEDGE_LINK: { verb: 'changed a guide on', passive: ['A guide on ', ' was changed'] },
  ISSUE_REVIEWED: { verb: 'checked an issue on', passive: ['An issue on ', ' was checked'] },
  MECHANIC_ASSIGNED: { verb: 'assigned a mechanic to', passive: ['A mechanic was assigned to ', ''] },
  MECHANIC_UNASSIGNED: { verb: 'removed a mechanic from', passive: ['A mechanic was removed from ', ''] },
  MECHANIC_GARAGE_CHANGED: { verb: 'changed the garage of', passive: ['The garage of ', ' was changed'] },
  // Spec 0046, AC-10
  PERSON_GARAGES_CHANGED: { verb: 'changed', passive: ['', ' were changed'] },
  // Spec 0041, AC-26: rows about no ticket, named after the report
  REPORT_EXPORTED: { verb: 'exported', passive: ['', ' was exported'] },
  REPORT_SENT: { verb: 'sent', passive: ['', ' was sent'] },
  SAVED_REPORT_CREATED: { verb: 'saved the report', passive: ['The report ', ' was saved'] },
  SAVED_REPORT_UPDATED: { verb: 'updated the saved report', passive: ['The saved report ', ' was updated'] },
  SAVED_REPORT_SHARED: { verb: 'shared the saved report', passive: ['The saved report ', ' was shared'] },
  SAVED_REPORT_UNSHARED: { verb: 'stopped sharing the saved report', passive: ['The saved report ', ' is no longer shared'] },
  SAVED_REPORT_DELETED: { verb: 'deleted the saved report', passive: ['The saved report ', ' was deleted'] },
  ATTACHMENT_ADDED: { verb: 'added a file to', passive: ['A file was added to ', ''] },
  ATTACHMENT_REMOVED: { verb: 'removed a file from', passive: ['A file was removed from ', ''] },
  ATTACHMENT_MOVED: { verb: 'moved a photo on', passive: ['A photo was moved on ', ''] },
  // Spec 0019, AC-19b
  TICKET_EDITED: { verb: 'edited', passive: ['', ' was edited'] },
  ISSUE_ADDED: { verb: 'added an issue to', passive: ['An issue was added to ', ''] },
  ISSUE_EDITED: { verb: 'edited an issue on', passive: ['An issue on ', ' was edited'] },
  ISSUE_REMOVED: { verb: 'removed an issue from', passive: ['An issue was removed from ', ''] },
  // Spec 0021, AC-15
  LOCKED: { verb: 'locked', tail: ' again', passive: ['', ' was locked again'] },
  STEP_CHECKED: { verb: 'ticked a step on', passive: ['A step was ticked on ', ''] },
  STEP_UNCHECKED: { verb: 'unticked a step on', passive: ['A step was unticked on ', ''] },
  // Spec 0023, AC-10
  STEP_ADDED: { verb: 'added a step to', passive: ['A step was added to ', ''] },
  STEP_REMOVED: { verb: 'removed a step from', passive: ['A step was removed from ', ''] },
  STEP_EDITED: { verb: 'reworded a step on', passive: ['A step was reworded on ', ''] },
  STEP_MOVED: { verb: 'moved a step on', passive: ['A step was moved on ', ''] },
  // Spec 0039, AC-17 and AC-27 (CHECKLIST category)
  TIME_AUTO_STOPPED: { verb: 'stopped a clock on', passive: ['A clock stopped by itself on ', ''] },
  TIME_STOPPED: { verb: 'stopped a clock on', passive: ['A clock was stopped on ', ''] },
  TIME_CORRECTED: { verb: 'changed time on', passive: ['Time was changed on ', ''] },
  TIME_ADDED: { verb: 'added time on', passive: ['Time was added on ', ''] },
  TIME_REMOVED: { verb: 'removed time on', passive: ['Time was removed on ', ''] },
  // Spec 0029, AC-8
  REFERRAL_OPENED_TICKET: { verb: 'opened', tail: ' from a VMMS referral', passive: ['', ' was opened from a VMMS referral'] },
  // Spec 0029, AC-9, AC-10 and AC-22. A rejection names its referral instead of a ticket
  REFERRAL_ADDED: { verb: 'added a VMMS referral to', passive: ['A VMMS referral was added to ', ''] },
  REFERRAL_REJECTED: { verb: 'sent back', passive: ['', ' was sent back'] },
  DELIVERY_RETRIED: { verb: 'retried a failed message for', passive: ['A failed message for ', ' was retried'] },
  DELIVERY_DISMISSED: { verb: 'dismissed a failed message for', passive: ['A failed message for ', ' was dismissed'] },
  // Spec 0029 (child 0003). The request is written as BMS, an auto decline as VRMS (AC-25)
  EXPEDITE_REQUESTED: { verb: 'asked to speed up', passive: ['Speeding up ', ' was requested'] },
  EXPEDITE_ACCEPTED: { verb: 'accepted a BMS expedite request on', passive: ['A BMS expedite request on ', ' was accepted'] },
  EXPEDITE_DECLINED: { verb: 'declined a BMS expedite request on', passive: ['A BMS expedite request on ', ' was declined'] },
  // Spec 0034, AC-12
  TRANSFER_REQUESTED: { verb: 'asked to hand off', passive: ['A handoff of ', ' was requested'] },
  TRANSFER_APPROVED: { verb: 'approved a handoff on', passive: ['A handoff on ', ' was approved'] },
  TRANSFER_DECLINED: { verb: 'rejected a handoff on', passive: ['A handoff on ', ' was rejected'] },
  TRANSFER_CANCELLED: { verb: 'closed a handoff request on', passive: ['A handoff request on ', ' was closed'] },
  // Spec 0038, AC-5
  OUTSOURCE_SENT: { verb: 'sent', tail: ' to an outside shop', passive: ['', ' was sent to an outside shop'] },
  JOB_ORDER_CREATED: { verb: 'printed the job order for', passive: ['The job order for ', ' was printed'] },
  OUTSOURCE_CLOSE_SUBMITTED: { verb: 'closed the shop job on', passive: ['The shop job on ', ' was closed'] },
  OUTSOURCE_APPROVED: { verb: 'approved the shop cost on', passive: ['The shop cost on ', ' was approved'] },
  OUTSOURCE_RETURNED: { verb: 'returned the shop job on', tail: ' for changes', passive: ['The shop job on ', ' was returned for changes'] },
  OUTSOURCE_BROUGHT_BACK: { verb: 'brought', tail: ' back in house', passive: ['', ' was brought back in house'] },
};

/** Spec 0038, AC-5: the outside shop event types; their rows carry the shop and the job order, never money. */
export const OUTSOURCE_EVENTS = ['OUTSOURCE_SENT', 'JOB_ORDER_CREATED', 'OUTSOURCE_CLOSE_SUBMITTED', 'OUTSOURCE_APPROVED', 'OUTSOURCE_RETURNED', 'OUTSOURCE_BROUGHT_BACK'];

/** "Pampanga Truck Care, job order REP-0142-S1, Specialist work", from what the row carries. */
export function outsourceLine(event: Pick<AuditEvent, 'changes'>): string | null {
  const shop = changeOf(event, 'shop')?.after;
  const jobOrder = changeOf(event, 'jobOrder')?.after;
  const reason = changeOf(event, 'outsourceReason')?.after;
  const parts = [shop, jobOrder && `job order ${jobOrder}`, reason].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

/** Spec 0041: the saved report's name, else the report key in words. */
function reportSubject(event: Pick<AuditEvent, 'changes'>): string | null {
  const saved = changeOf(event, 'savedReportName')?.after;
  if (saved) return saved;
  const key = changeOf(event, 'report')?.after;
  if (!key) return null;
  const words = key.split('-').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Spec 0041, AC-25 and AC-39: how a report left: its format or cadence, rows and any failure. */
export function reportLine(event: Pick<AuditEvent, 'type' | 'changes'>): string | null {
  if (event.type !== 'REPORT_EXPORTED' && event.type !== 'REPORT_SENT') return null;
  const value = (field: string) => changeOf(event, field)?.after;
  const how = value('format')?.toUpperCase() ?? value('frequency')?.toLowerCase();
  const rows = value('rows');
  const outcome = value('outcome');
  const parts = [how, value('period'), rows && `${rows} rows`, outcome && outcome !== 'ok' && outcome];
  return parts.filter(Boolean).join(', ') || null;
}

/**
 * Spec 0029: what a row about no ticket is about, in place of the repair number: the VMMS
 * referral's work order ("VMMS referral WO-2026-0042"), or "a VMMS referral" for a message.
 */
export function ticketlessSubject(event: Pick<AuditEvent, 'changes'>): string {
  const report = reportSubject(event);
  if (report) return report;
  // Spec 0040: a garage change is about a mechanic
  const mechanic = changeOf(event, 'mechanicGarage') && changeOf(event, 'mechanic')?.after;
  if (mechanic) return mechanic;
  // Spec 0046: the person is named by the `person` field; `personGarages` holds only garage names
  const person = changeOf(event, 'personGarages') && changeOf(event, 'person');
  const personName = person && (person.after ?? person.before);
  if (personName) return `${personName}’s garages`;
  const referral = changeOf(event, 'referral')?.after;
  return referral ? `VMMS referral ${referral}` : 'a VMMS referral';
}

/** Spec 0039, AC-17 and AC-27: time log audit event types (CHECKLIST category). */
export const TIME_AUDIT_EVENTS = [
  'TIME_AUTO_STOPPED',
  'TIME_STOPPED',
  'TIME_CORRECTED',
  'TIME_ADDED',
  'TIME_REMOVED',
] as const;

function isValidIso(value: string | null | undefined): value is string {
  return Boolean(value && Number.isFinite(Date.parse(value)));
}

function timePhrase(type: string, changes: readonly AuditChange[]): EventPhrase | null {
  const mechanic = changes.find((c) => c.field === 'mechanic');
  const person = mechanic?.after ?? mechanic?.before ?? null;
  if (type === 'TIME_AUTO_STOPPED') {
    const endedAt = changes.find((c) => c.field === 'endedAt')?.after ?? null;
    const at = isValidIso(endedAt) ? ` at ${formatClockTime(endedAt)}` : '';
    const subject = person ? `${person}’s clock` : 'A clock';
    return {
      verb: `stopped ${person ? `${person}’s` : 'a'} clock${at} on`,
      passive: [`${subject} stopped by itself${at} on `, ''],
    };
  }
  if (!person) return null;
  switch (type) {
    case 'TIME_STOPPED':
      return { verb: `stopped ${person}’s clock on`, passive: [`${person}’s clock was stopped on `, ''] };
    case 'TIME_CORRECTED':
      return { verb: `changed ${person}’s time on`, passive: [`${person}’s time was changed on `, ''] };
    case 'TIME_ADDED':
      return { verb: `added ${person}’s time on`, passive: [`${person}’s time was added on `, ''] };
    case 'TIME_REMOVED':
      return { verb: `removed ${person}’s time on`, passive: [`${person}’s time was removed on `, ''] };
    default:
      return null;
  }
}

/** The type's wording; an unknown type reads as its raw name. */
export function eventPhrase(type: string, changes?: readonly AuditChange[]): EventPhrase {
  if (changes && changes.length > 0) {
    const specific = timePhrase(type, changes);
    if (specific) return specific;
  }
  const own = Object.prototype.hasOwnProperty.call(EVENT_PHRASES, type);
  return (own && EVENT_PHRASES[type]) || { verb: `${type} on`, passive: [`${type} on `, ''] };
}

/** Spec 0024, AC-15: the event as plain text, the ticket named "this ticket". */
export function eventText(event: Pick<AuditEvent, 'type' | 'actor'> & { changes?: AuditChange[] }): string {
  const phrase = eventPhrase(event.type, event.changes);
  const name = actorLabel(event);
  if (name) return `${name} ${phrase.verb} this ticket${phrase.tail ?? ''}`;
  const [before, after] = phrase.passive;
  const text = `${before}this ticket${after}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The change to one field, or undefined when the event didn't change it. */
export function changeOf(event: Pick<AuditEvent, 'changes'>, field: string): AuditChange | undefined {
  return event.changes.find((change) => change.field === field);
}

const REVIEW_MARKS: Record<string, string> = { GOOD: 'Looks good', NOT_FIXED: 'Not fixed' };

/** Spec 0035, child 0002: the mark a verifier gave an issue (Cleared when taken off), then the note. */
export function issueReviewLines(event: Pick<AuditEvent, 'changes'>): string[] {
  const mark = changeOf(event, 'reviewMark');
  const note = changeOf(event, 'reviewNote')?.after;
  const lines: string[] = [];
  if (mark) lines.push(mark.after ? (REVIEW_MARKS[mark.after] ?? mark.after) : 'Cleared');
  if (note) lines.push(note);
  return lines;
}

/** A stored amount ("1200.00") as pesos; an empty one reads as nothing recorded. */
const peso = (amount: string | null) => (amount == null ? 'none' : formatPeso(Number(amount)));

function moneyMove(change: AuditChange) {
  return change.before == null ? peso(change.after) : `${peso(change.before)} → ${peso(change.after)}`;
}

/** "₱4,000 → ₱5,200 total", or null when the total didn't change. */
export function costTotalLine(event: AuditEvent) {
  const total = changeOf(event, 'totalCost');
  return total ? `${moneyMove(total)} total` : null;
}

/** One line per part that changed: "Parts ₱3,000 → ₱3,500", "Labor ₱1,000 → ₱1,700", "Lump sum". No separators (spec 0024, AC-19). */
export function costDetailLines(event: AuditEvent): string[] {
  const parts = changeOf(event, 'partsCost');
  const labor = changeOf(event, 'laborCost');
  const lumpSum = changeOf(event, 'isLumpSum');
  // Spec 0038: the shop's final cost, and the ticket's outside shop total
  const shopFinal = changeOf(event, 'shopFinalCost');
  const outsourced = changeOf(event, 'outsourcedCost');
  return [
    parts && `Parts ${moneyMove(parts)}`,
    labor && `Labor ${moneyMove(labor)}`,
    shopFinal && `Shop’s final cost ${moneyMove(shopFinal)}`,
    outsourced && `Outside shops ${moneyMove(outsourced)}`,
    lumpSum && (lumpSum.after === 'true' ? 'Lump sum' : 'Itemized'),
  ].filter((line): line is string => Boolean(line));
}

/** Spec 0018, AC-18: the photo kinds read as their group, whatever label the row was written with. */
const PHOTO_GROUPS: Record<string, string> = { VEHICLE_PHOTO: 'Before', PROOF: 'After' };

/** The file name from a stored "<label>: <name>" (the label never holds ": "). */
function fileNameOf(stored: string) {
  const at = stored.indexOf(': ');
  return at >= 0 ? stored.slice(at + 2) : stored;
}

/**
 * The line under an attachment added or removed event. A photo names its group ("Before photo:
 * front.jpg"), so rows written as "Vehicle photo" or "Proof of completion" read the new way too.
 */
export function attachmentLine(event: Pick<AuditEvent, 'changes'>): string | null {
  const file = changeOf(event, 'attachment');
  const stored = file?.after ?? file?.before;
  if (!stored) return null;
  const group = PHOTO_GROUPS[changeOf(event, 'kind')?.after ?? ''];
  return group ? `${group} photo: ${fileNameOf(stored)}` : stored;
}

/** Spec 0018, AC-18: "Moved a photo from Before to After", or null when the change is missing. */
export function photoMoveLine(event: Pick<AuditEvent, 'changes'>): string | null {
  const kind = changeOf(event, 'kind');
  const from = PHOTO_GROUPS[kind?.before ?? ''];
  const to = PHOTO_GROUPS[kind?.after ?? ''];
  return from && to ? `Moved a photo from ${from} to ${to}` : null;
}

/** The moved file's name, for the line under the move. */
export function movedFileName(event: Pick<AuditEvent, 'changes'>): string | null {
  const file = changeOf(event, 'attachment');
  const stored = file?.after ?? file?.before;
  return stored ? fileNameOf(stored) : null;
}

// ── Spec 0019, AC-19b: edits after create ───────────────────────────────────────

const ACCOUNT_LABELS: Record<string, string> = { ONLINE: 'Online', CORPORATE: 'Corporate' };

function account(type: string | null | undefined, corporation: string | null | undefined) {
  if (!type) return 'Not set';
  const label = ACCOUNT_LABELS[type] ?? type;
  return type === 'CORPORATE' && corporation ? `${label} (${corporation})` : label;
}

/** One plain line per change on a TICKET_EDITED row: "Priority: Medium → High". */
export function ticketEditLines(event: Pick<AuditEvent, 'changes'>): string[] {
  const lines: string[] = [];
  const driver = changeOf(event, 'driver');
  if (driver) lines.push(`Driver: ${driver.before ?? 'None'} → ${driver.after ?? 'None'}`);
  const odometer = changeOf(event, 'odometer');
  if (odometer) {
    const km = (v: string | null) => (v == null ? 'None' : Number(v).toLocaleString('en-US'));
    lines.push(`Odometer: ${km(odometer.before)} → ${km(odometer.after)} km`);
  }
  const priority = changeOf(event, 'priority');
  if (priority) {
    const label = (v: string | null) => (v ? (PRIORITY_MAP[v]?.label ?? v) : 'None');
    lines.push(`Priority: ${label(priority.before)} → ${label(priority.after)}`);
  }
  // Spec 0029 (child 0003): the expected return date, which BMS plans around
  const due = changeOf(event, 'dueAt');
  if (due) {
    const when = (v: string | null) => (v ? formatDateTime(v) : 'None');
    lines.push(`Due: ${when(due.before)} → ${when(due.after)}`);
  }
  const type = changeOf(event, 'accountType');
  const corporation = changeOf(event, 'corporation');
  if (type) {
    lines.push(`Account: ${account(type.before, corporation?.before)} → ${account(type.after, corporation?.after)}`);
  } else if (corporation) {
    lines.push(`Corporation: ${corporation.before ?? 'None'} → ${corporation.after ?? 'None'}`);
  }
  return lines;
}

/**
 * Spec 0021, AC-15: the free text a TICKET_EDITED row can carry after an unlock, "Remarks: old →
 * new" and "Cancel reason: old → new". Kept apart from ticketEditLines because they can be long
 * and render clamped, with the full line in a tooltip.
 */
export function ticketTextLines(event: Pick<AuditEvent, 'changes'>): string[] {
  const lines: string[] = [];
  const remarks = changeOf(event, 'remarks');
  if (remarks) lines.push(`Remarks: ${remarks.before ?? 'None'} → ${remarks.after ?? 'None'}`);
  const reason = changeOf(event, 'cancellationReason');
  if (reason) lines.push(`Cancel reason: ${reason.before ?? 'None'} → ${reason.after ?? 'None'}`);
  return lines;
}

/**
 * Spec 0023, AC-10: the muted line under a checklist edit: "3. Torque the caliper bolts" for an
 * added or removed step, "Old → new" for a reworded one, "Step 5 → step 2" for a moved one.
 */
export function checklistEditLine(event: Pick<AuditEvent, 'type' | 'changes'>): string | null {
  const position = changeOf(event, 'position');
  const text = changeOf(event, 'text');
  switch (event.type) {
    case 'STEP_ADDED':
      return position?.after && text?.after ? `${position.after}. ${text.after}` : null;
    case 'STEP_REMOVED':
      return position?.before && text?.before ? `${position.before}. ${text.before}` : null;
    case 'STEP_EDITED':
      return text ? `${text.before ?? ''} → ${text.after ?? ''}` : null;
    case 'STEP_MOVED':
      return position?.before && position.after ? `Step ${position.before} → step ${position.after}` : null;
    default:
      return null;
  }
}

/** Spec 0021, AC-15: the ticked or unticked step, "2. Check brake fluid". */
export function stepLine(event: Pick<AuditEvent, 'changes'>): string | null {
  return changeOf(event, 'step')?.after ?? null;
}

function formatTimeSpan(start: string | null, end: string | null, withDate: boolean): string | null {
  const hasStart = isValidIso(start);
  const hasEnd = isValidIso(end);
  if (hasStart && hasEnd) {
    const startTime = formatClockTime(start);
    const endTime = formatClockTime(end);
    const sameDay = dayKey(start) === dayKey(end);
    if (withDate) {
      return sameDay
        ? `${formatShortDate(start)} ${startTime} to ${endTime}`
        : `${formatShortDate(start)} ${startTime} to ${formatShortDate(end)} ${endTime}`;
    }
    return sameDay ? `${startTime} to ${endTime}` : `${startTime} to ${formatShortDate(end)} ${endTime}`;
  }
  if (hasStart) return withDate ? `${formatShortDate(start)} ${formatClockTime(start)}` : formatClockTime(start);
  if (hasEnd) return withDate ? `${formatShortDate(end)} ${formatClockTime(end)}` : formatClockTime(end);
  return null;
}

/**
 * Spec 0039, AC-17 and AC-27: the Manila-time detail line under a time log audit row, such as
 * "08:00 to 10:00, now 08:00 to 09:30". Names the day when the work was on another day than the
 * row. Never outputs raw ISO strings or field names.
 */
export function timeEventLine(event: Pick<AuditEvent, 'type' | 'changes'> & { at?: string }): string | null {
  const startChange = changeOf(event, 'startedAt');
  const endChange = changeOf(event, 'endedAt');
  const workStart = startChange?.before ?? startChange?.after ?? null;
  const otherDay = isValidIso(event.at) && isValidIso(workStart) && dayKey(event.at) !== dayKey(workStart);
  switch (event.type) {
    case 'TIME_CORRECTED': {
      const beforeStart = startChange?.before ?? null;
      const afterStart = startChange?.after ?? null;
      const beforeEnd = endChange?.before ?? null;
      const afterEnd = endChange?.after ?? null;
      const bothFull =
        isValidIso(beforeStart) && isValidIso(beforeEnd) && isValidIso(afterStart) && isValidIso(afterEnd);
      if (bothFull) {
        const dayChanged = otherDay || dayKey(beforeStart) !== dayKey(afterStart) || dayKey(beforeEnd) !== dayKey(afterEnd);
        const beforeText = formatTimeSpan(beforeStart, beforeEnd, dayChanged);
        const afterText = formatTimeSpan(afterStart, afterEnd, dayChanged);
        return beforeText && afterText ? `${beforeText}, now ${afterText}` : null;
      }
      if (isValidIso(beforeStart) && isValidIso(afterStart) && !isValidIso(beforeEnd) && !isValidIso(afterEnd)) {
        const dayChanged = otherDay || dayKey(beforeStart) !== dayKey(afterStart);
        const beforeText = formatTimeSpan(beforeStart, null, dayChanged);
        const afterText = formatTimeSpan(afterStart, null, dayChanged);
        return beforeText && afterText ? `Start ${beforeText}, now ${afterText}` : null;
      }
      if (isValidIso(beforeEnd) && isValidIso(afterEnd) && !isValidIso(beforeStart) && !isValidIso(afterStart)) {
        const dayChanged = otherDay || dayKey(beforeEnd) !== dayKey(afterEnd);
        const beforeText = formatTimeSpan(null, beforeEnd, dayChanged);
        const afterText = formatTimeSpan(null, afterEnd, dayChanged);
        return beforeText && afterText ? `End ${beforeText}, now ${afterText}` : null;
      }
      const beforeText = formatTimeSpan(beforeStart, beforeEnd, otherDay);
      const afterText = formatTimeSpan(afterStart, afterEnd, otherDay);
      if (beforeText && afterText) return `${beforeText}, now ${afterText}`;
      return afterText ? `Now ${afterText}` : null;
    }
    case 'TIME_ADDED': {
      return formatTimeSpan(startChange?.after ?? null, endChange?.after ?? null, otherDay);
    }
    case 'TIME_STOPPED': {
      const start = startChange?.after ?? startChange?.before ?? null;
      const end = endChange?.after ?? null;
      if (isValidIso(start) && isValidIso(end)) return formatTimeSpan(start, end, otherDay);
      return isValidIso(end) ? `Stopped at ${formatClockTime(end)}` : null;
    }
    case 'TIME_REMOVED': {
      const start = startChange?.before ?? startChange?.after ?? null;
      const end = endChange?.before ?? endChange?.after ?? null;
      if (isValidIso(start) && isValidIso(end)) return formatTimeSpan(start, end, otherDay);
      return isValidIso(start) ? `Started at ${formatTimeSpan(start, null, otherDay)}` : null;
    }
    case 'TIME_AUTO_STOPPED': {
      const start = startChange?.after ?? startChange?.before ?? null;
      const end = endChange?.after ?? null;
      return isValidIso(start) && isValidIso(end) ? formatTimeSpan(start, end, otherDay) : null;
    }
    default:
      return null;
  }
}

/** An issue's stored text without its leading "[System] ". */
const withoutSystem = (text: string) => text.replace(/^\[[^\]]*\]\s*/, '');
/** The system that prefix named, as a quiet line of its own. */
const systemLine = (text: string) => {
  const system = /^\[([^\]]*)\]/.exec(text)?.[1];
  return system ? [`System: ${system}`] : [];
};

/** The lines under an issue event: its text, and what else changed or went with it. */
export function issueEventLines(event: Pick<AuditEvent, 'type' | 'changes'>): string[] {
  if (event.type === 'ISSUE_ADDED') {
    const issue = changeOf(event, 'issue');
    return issue?.after ? [withoutSystem(issue.after), ...systemLine(issue.after)] : [];
  }
  if (event.type === 'ISSUE_EDITED') {
    const lines: string[] = [];
    const description = changeOf(event, 'description');
    if (description?.after) lines.push(`Now: ${withoutSystem(description.after)}`);
    if (description?.before) lines.push(`Was: ${withoutSystem(description.before)}`);
    const system = changeOf(event, 'system');
    if (system) lines.push(`System: ${system.before ?? 'None'} → ${system.after ?? 'None'}`);
    const fix = changeOf(event, 'knowledgeEntry');
    if (fix?.before && !fix.after) lines.push(`Guide removed: ${fix.before}`);
    return lines;
  }
  if (event.type === 'ISSUE_REMOVED') {
    const lines: string[] = [];
    const issue = changeOf(event, 'issue');
    if (issue?.before) lines.push(withoutSystem(issue.before), ...systemLine(issue.before));
    const note = changeOf(event, 'resolutionNote');
    if (note?.before) lines.push(`What fixed it: ${note.before}`);
    return lines;
  }
  return [];
}
