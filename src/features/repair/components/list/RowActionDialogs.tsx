import { useToast } from '../../../../context/toast';
import { getApiErrorMessage, getApiErrorStatus, getConflictCode, getInvalidTransition } from '../../../../lib/api/errors';
import { startHold, type StartHoldBody } from '../../../../lib/api/holdsApi';
import { bringBackInHouse, sendToShop } from '../../../../lib/api/outsourceApi';
import { changeDueDate, moveTicketGarage, overrideRepairStatus, resetDueDate, setMechanics, updateRepairStatus } from '../../../../lib/api/repairApi';
import { useCan } from '../../../../lib/permissions/usePermissions';
import type { RepairTicket } from '../../../../types';
import { AssignMechanicDialog } from '../AssignMechanicDialog';
import { DueDateDialog } from '../due/DueDateDialog';
import { PutOnHoldDialog } from '../hold/PutOnHoldDialog';
import { MoveGarageDialog } from '../MoveGarageDialog';
import { SendToShopDialog } from '../outsource/SendToShopDialog';
import { StatusOverrideDialog } from '../StatusOverrideDialog';
import { TicketNoteDialog } from '../TicketNoteDialog';
import { localToIso, type DueDateValues } from '../../lib/dueDateEdit';
import { isCantMoveNow, moveGarageToast } from '../../lib/moveGarage';
import { STALE_TICKET_MESSAGE } from '../../lib/nextAction';
import { RETURN_REASON_MIN } from '../../lib/outsource';
import type { RowDialogKind } from '../../lib/rowActions';
import { overrideToast } from '../../lib/statusOverride';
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
  const setsShopAmount = useCan('ticket.outsource.costs');
  if (!dialog) return null;
  const { ticket } = dialog;
  const rep = ticket.repairNumber;
  const close = (open: boolean) => !open && onClose();

  /** `stays` marks a refusal the dialog itself shows, such as a shop that left VMMS's list. */
  const run = async <T,>(send: () => Promise<T>, done: string | ((result: T) => string), stays?: (err: unknown) => boolean) => {
    try {
      const result = await send();
      onClose();
      onSaved();
      showToast(typeof done === 'string' ? done : done(result), 'success');
    } catch (err) {
      if (stays?.(err)) throw err;
      if (getApiErrorStatus(err) === 422 || getApiErrorStatus(err) === 409 || getInvalidTransition(err)) {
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

  if (dialog.kind === 'moveGarage') {
    return (
      <MoveGarageDialog
        open
        onOpenChange={close}
        ticket={ticket}
        onSave={(values) =>
          run(
            () => moveTicketGarage(ticket.id, { ...values, reason: values.reason.trim(), lastUpdatedAt: ticket.updatedAt }),
            (moved) => moveGarageToast(moved.repairNumber, moved.garage.name),
            isCantMoveNow,
          )
        }
      />
    );
  }

  if (dialog.kind === 'outsource') {
    return (
      <SendToShopDialog
        open
        onOpenChange={close}
        ticketId={ticket.id}
        repairNumber={rep}
        lastUpdatedAt={ticket.updatedAt}
        canSetAmount={setsShopAmount}
        onSubmit={(body) =>
          run(
            () => sendToShop(ticket.id, body),
            ({ job }) => `${rep} is at ${job.shopName}. ${job.jobOrderId ? `Job order ${job.jobOrderNumber} is ready.` : 'The job order isn’t ready yet.'}`,
            (err) => getConflictCode(err) === 'SHOP_NOT_LISTED',
          )
        }
      />
    );
  }

  if (dialog.kind === 'bringBack') {
    return (
      <TicketNoteDialog
        open
        onOpenChange={close}
        title={`Bring ${rep} back in house?`}
        description="The shop job ends, the ticket goes back to Open with no shop, and its due date is worked out again."
        fieldLabel="Why"
        requiredMessage="Say why it comes back."
        minLength={RETURN_REASON_MIN}
        confirmLabel="Bring back"
        onSubmit={(reason) => run(() => bringBackInHouse(ticket.id, reason.trim(), ticket.updatedAt), `${rep} is back in house.`)}
      />
    );
  }

  if (dialog.kind === 'override') {
    return (
      <StatusOverrideDialog
        open
        onOpenChange={close}
        ticket={ticket}
        onSave={(values) =>
          run(
            () => overrideRepairStatus(ticket.id, { ...values, expectedStatus: ticket.status }),
            (updated) => overrideToast(rep, updated.status),
          )
        }
      />
    );
  }

  if (dialog.kind === 'cancel') {
    return (
      <TicketNoteDialog
        open
        onOpenChange={close}
        title={`Cancel ${rep}?`}
        fieldLabel="Cancellation reason"
        requiredMessage="Enter a reason for cancelling."
        confirmLabel="Cancel ticket"
        cancelLabel="Keep ticket"
        destructive
        onSubmit={(reason) =>
          run(() => updateRepairStatus(ticket.id, 'CANCELLED', { cancellationReason: reason.trim(), lastUpdatedAt: ticket.updatedAt }), `${rep} is cancelled.`)
        }
      />
    );
  }

  const sendHold = (body: Omit<StartHoldBody, 'lastUpdatedAt'>) =>
    run(() => startHold(ticket.id, { ...body, lastUpdatedAt: ticket.updatedAt }), 'Put on hold');
  return <PutOnHoldDialog open onOpenChange={close} repairNumber={rep} approver={approver} onSubmit={sendHold} />;
}
