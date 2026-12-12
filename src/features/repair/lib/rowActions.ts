import type { RepairTicket } from '../../../types';
import { isFinishedStatus } from '../../../lib/repairStatus';
import { canPutOnHold } from './hold';
import { canMoveGarage } from './moveGarage';
import { canBringBack } from './outsource';
import { ticketEditable } from './ticketEdits';

/** A row menu action that opens one of the detail page's dialogs. */
export type RowDialogKind = 'mechanics' | 'dueDate' | 'hold' | 'moveGarage' | 'bringBack' | 'outsource' | 'override' | 'cancel';

export type RowMenuItem = { kind: RowDialogKind | 'copyId'; label: string; destructive?: boolean };

type RowTicket = Pick<RepairTicket, 'status' | 'isUnlocked' | 'can' | 'hold' | 'mechanics' | 'outsourceJob'>;

/**
 * Ticket list QA (Dec 2026): the row menu offers what the detail page would, from the same flags.
 * Open ticket comes first and is added by the page. `assignedToMe` is true on a list that only
 * holds the viewer's own tickets, `overrides` is true with ticket.status.override; the server checks the hold rules again either way.
 */
export function rowMenuItems(row: RowTicket, options: { approver: boolean; assignedToMe: boolean; overrides?: boolean }): RowMenuItem[] {
  const items: RowMenuItem[] = [];
  if (row.can.assign && ticketEditable(row)) {
    items.push({ kind: 'mechanics', label: row.mechanics?.length ? 'Change mechanics' : 'Assign mechanics' });
  }
  if (row.can.editDueDate && row.status !== 'ON_HOLD') items.push({ kind: 'dueDate', label: 'Change due date' });
  if (canPutOnHold(row, options)) items.push({ kind: 'hold', label: 'Put on hold' });
  if (canMoveGarage(row)) items.push({ kind: 'moveGarage', label: 'Move to another garage' });
  if (canBringBack(row)) items.push({ kind: 'bringBack', label: 'Bring back in house' });
  if (row.can.outsource) items.push({ kind: 'outsource', label: 'Send to outside shop' });
  if (options.overrides) items.push({ kind: 'override', label: 'Change status' });
  items.push({ kind: 'copyId', label: 'Copy ticket ID' });
  // Spec 0014, M14: any open status, with the administer right
  if (row.can.administer && !isFinishedStatus(row.status)) items.push({ kind: 'cancel', label: 'Cancel ticket', destructive: true });
  return items;
}
