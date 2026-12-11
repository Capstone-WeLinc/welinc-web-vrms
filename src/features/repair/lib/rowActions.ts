import type { RepairTicket } from '../../../types';
import { canPutOnHold } from './hold';
import { ticketEditable } from './ticketEdits';

/** A row menu action that opens one of the detail page's dialogs. */
export type RowDialogKind = 'mechanics' | 'dueDate' | 'hold';

export type RowMenuItem = { kind: RowDialogKind | 'copyId'; label: string };

type RowTicket = Pick<RepairTicket, 'status' | 'isUnlocked' | 'can' | 'hold' | 'mechanics'>;

/**
 * Ticket list QA (Dec 2026): the row menu offers what the detail page would, from the same flags.
 * Open ticket comes first and is added by the page. `assignedToMe` is true on a list that only
 * holds the viewer's own tickets; the server checks the hold rules again either way.
 */
export function rowMenuItems(row: RowTicket, options: { approver: boolean; assignedToMe: boolean }): RowMenuItem[] {
  const items: RowMenuItem[] = [];
  if (row.can.assign && ticketEditable(row)) {
    items.push({ kind: 'mechanics', label: row.mechanics?.length ? 'Change mechanics' : 'Assign mechanics' });
  }
  if (row.can.editDueDate && row.status !== 'ON_HOLD') items.push({ kind: 'dueDate', label: 'Change due date' });
  if (canPutOnHold(row, options)) items.push({ kind: 'hold', label: 'Put on hold' });
  items.push({ kind: 'copyId', label: 'Copy ticket ID' });
  return items;
}
