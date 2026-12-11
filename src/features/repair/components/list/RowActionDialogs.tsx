import { useToast } from '../../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus, getInvalidTransition } from '../../../../lib/api/errors';
import { startHold, type StartHoldBody } from '../../../../lib/api/holdsApi';
import { changeDueDate, resetDueDate, setMechanics } from '../../../../lib/api/repairApi';
import type { RepairTicket } from '../../../../types';
import { AssignMechanicDialog } from '../AssignMechanicDialog';
import { DueDateDialog } from '../due/DueDateDialog';
import { PutOnHoldDialog } from '../hold/PutOnHoldDialog';
import { localToIso, type DueDateValues } from '../../lib/dueDateEdit';
import { STALE_TICKET_MESSAGE } from '../../lib/nextAction';
import type { RowDialogKind } from '../../lib/rowActions';
import { editNeedsReason } from '../../lib/ticketEdits';

export type RowDialog = { kind: RowDialogKind; ticket: RepairTicket };

/**
 * The repair list's row menu dialogs: the same dialogs and calls as the detail page, each from the
 * row as the menu opened it (its `updatedAt` is the lock). A ticket that changed meanwhile closes
 * the dialog and refreshes the list.
 */
export function RowActionDialogs({
  dialog,
  approver,
  onClose,
  onSaved,
}: {
  dialog: RowDialog | null;
  approver: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  if (!dialog) return null;
  const { ticket } = dialog;
  const rep = ticket.repairNumber;
  const close = (open: boolean) => !open && onClose();

  const run = async (send: () => Promise<unknown>, done: string) => {
    try {
      await send();
      onClose();
      onSaved();
      showToast(done, 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409 || getInvalidTransition(err)) {
        onClose();
        onSaved();
        showToast(getApiErrorMessage(err, STALE_TICKET_MESSAGE), 'warning');
        return;
      }
      throw err;
    }
  };

  if (dialog.kind === 'mechanics') {
    return (
      <AssignMechanicDialog
        open
        onOpenChange={close}
        repairNumber={rep}
        garage={ticket.garage ?? ticket.garageLocation}
        status={ticket.status}
        current={ticket.mechanics ?? []}
        needsReason={editNeedsReason(ticket)}
        onSubmit={(ids, reason) =>
          run(() => setMechanics(ticket.id, ids, { lastUpdatedAt: ticket.updatedAt, reason }), `Mechanics on ${rep} are updated.`)
        }
      />
    );
  }

  if (dialog.kind === 'dueDate') {
    const save = (values: DueDateValues) => {
      const base = { reason: values.reason, lastUpdatedAt: ticket.updatedAt };
      return run(
        () => (values.mode === 'automatic' ? resetDueDate(ticket.id, base) : changeDueDate(ticket.id, { ...base, dueAt: localToIso(values.dueAt) })),
        `Due date on ${rep} is saved.`,
      );
    };
    return <DueDateDialog open onOpenChange={close} ticket={ticket} onSave={save} />;
  }

  const sendHold = (body: Omit<StartHoldBody, 'lastUpdatedAt'>) =>
    run(() => startHold(ticket.id, { ...body, lastUpdatedAt: ticket.updatedAt }), 'Put on hold');
  return <PutOnHoldDialog open onOpenChange={close} repairNumber={rep} approver={approver} onSubmit={sendHold} />;
}
