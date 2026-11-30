import { useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Info, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { FormField } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { statusLabel } from '../../../components/shared/statusLabels';
import { getApiErrorMessage, getOpenTicketExists, getTruckInactive } from '../../../lib/api/errors';
import type { RepairTicket } from '../../../types';
import { guardedClose } from '../hooks/useEditSession';
import {
  isBlockedTarget,
  overrideConsequences,
  overrideTargets,
  reopenBlock,
  reopenBlockText,
  statusOverrideSchema,
  type ReopenBlock,
  type StatusOverrideValues,
} from '../lib/statusOverride';
import { EDIT_REASON_MAX, EDIT_REASON_MIN } from '../lib/ticketEdits';

interface StatusOverrideDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The ticket as the dialog opened: its status is sent as `expectedStatus`. */
  ticket: RepairTicket;
  /** Resolve once saved (the dialog closes); throw to show the message here. */
  onSave: (values: StatusOverrideValues) => Promise<void>;
}

/**
 * Spec 0033, AC-2 and AC-10: an Admin sets the ticket to another core status with a reason, outside
 * the normal steps. The lines under the picker say what the change will do before it is confirmed.
 */
export function StatusOverrideDialog({ open, onOpenChange, ticket, onSave }: StatusOverrideDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  // AC-10: the overdue line compares the due date with the time the dialog opened
  const [openedAt] = useState(() => Date.now());
  const targets = overrideTargets(ticket);
  // AC-12: the server's refusal on Confirm wins over the warning the ticket came with
  const [serverBlock, setServerBlock] = useState<ReopenBlock | null>(null);
  const block = serverBlock ?? reopenBlock(ticket);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { isDirty, isSubmitting },
  } = useForm<StatusOverrideValues>({
    resolver: zodResolver(statusOverrideSchema),
    mode: 'onTouched',
    defaultValues: { status: undefined, reason: '' },
  });
  const to = useWatch({ control, name: 'status' });
  const lines = to && !isBlockedTarget(block, to) ? overrideConsequences(ticket, to, openedAt, !!ticket.truckInVmms) : [];

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: StatusOverrideValues) => {
    setFormError(null);
    try {
      await onSave(values);
    } catch (err) {
      // AC-12: a reopen refused on Confirm shows as the blocked line; the reason stays
      const openTicket = getOpenTicketExists(err);
      if (openTicket || getTruckInactive(err)) {
        setServerBlock(openTicket ? { kind: 'open', ticket: openTicket.ticket } : { kind: 'inactive' });
        setValue('status', undefined as never, { shouldValidate: false });
        return;
      }
      setFormError(getApiErrorMessage(err, 'That didn’t save. Try again.'));
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title="Change status"
      description={`Now ${statusLabel(ticket.status)}. Use this only to fix a mistake the normal steps can’t. It skips the usual checks and is marked as an override in the history.`}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            {to ? `Set to ${statusLabel(to)}` : 'Change status'}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        {formError && <FormAlert message={formError} />}
        <FormField
          control={control}
          name="status"
          label="New status"
          required
          render={({ field, controlProps, labelId }) => (
            <ChoiceChipGroup id={controlProps.id} aria-labelledby={labelId} aria-describedby={controlProps['aria-describedby']} value={field.value ?? ''} onValueChange={field.onChange}>
              {targets.map((target, i) => (
                <ChoiceChip key={target} value={target} disabled={isBlockedTarget(block, target)} ref={i === 0 ? field.ref : undefined} onBlur={field.onBlur}>
                  {statusLabel(target)}
                </ChoiceChip>
              ))}
            </ChoiceChipGroup>
          )}
        />
        {block && <ReopenBlockedLine block={block} />}
        {lines.length > 0 && (
          // AC-10: advice only; the server never refuses an override for these
          <div role="status" className="flex gap-2 rounded-md border border-border bg-muted p-3 text-body">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <ul className="flex flex-col gap-1">
              {lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        <FormField
          control={control}
          name="reason"
          label="Reason"
          required
          description={`It goes in the ticket’s history and to the mechanics. ${EDIT_REASON_MIN} to ${EDIT_REASON_MAX} characters.`}
          render={({ field, controlProps }) => <Textarea {...field} {...controlProps} rows={3} maxLength={EDIT_REASON_MAX} />}
        />
      </form>
    </ResponsiveDialog>
  );
}

/** AC-12: why the open statuses are greyed out, in the server's words, linking the other ticket. */
function ReopenBlockedLine({ block }: { block: ReopenBlock }) {
  const { before, after } = reopenBlockText(block);
  return (
    <div role="alert" className="flex gap-2 rounded-md border border-border bg-muted p-3 text-body">
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
      <p>
        {before}
        {block.kind === 'open' && (
          <Link to={`/repairs/${block.ticket.id}`} className="font-medium underline underline-offset-2">
            {block.ticket.repairNumber}
          </Link>
        )}
        {after}
      </p>
    </div>
  );
}
