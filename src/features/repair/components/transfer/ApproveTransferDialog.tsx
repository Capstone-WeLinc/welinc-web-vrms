import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import type { TransferRequest } from '../../../../types';
import { useTransferOptions } from '../../hooks/useTransferOptions';
import type { GarageRef } from '../../lib/mechanicOrder';
import { needsReplacement } from '../../lib/transfer';

interface ApproveTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repairNumber: string;
  /** The ticket's garage, whose mechanics are listed first (spec 0046, AC-15). */
  garage?: GarageRef;
  request: TransferRequest;
  /** The ticket's mechanics as the page shows them, the requester among them. */
  onTicket: readonly string[];
  /** Resolve once approved (the page closes the dialog); throw to show the message here. */
  onSubmit: (replacementMechanicId?: string) => Promise<void>;
}

/**
 * Spec 0034, AC-5: approve a handoff. The requester leaves the ticket and the picked mechanic joins,
 * in one save, and the status stays. The suggested mechanic starts picked while still allowed. A
 * replacement is needed only when the requester is alone on the ticket.
 */
export function ApproveTransferDialog({ open, onOpenChange, repairNumber, garage, request, onTicket, onSubmit }: ApproveTransferDialogProps) {
  const pickerId = useId();
  const { loading, failed, retry, candidates, options } = useTransferOptions(open, onTicket, false, garage);
  // Null until someone picks; until then the suggestion stands in when it is still allowed
  const [picked, setPicked] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggested = request.suggestedMechanic?.id;
  const replacement = picked ?? (suggested && candidates.some((m) => m.id === suggested) ? suggested : '');
  const required = needsReplacement(onTicket.length);
  const canSave = !required || replacement !== '';
  const staying = onTicket.length - 1;

  const submit = async () => {
    if (saving || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(replacement || undefined);
    } catch (err) {
      setError(getApiErrorMessage(err, 'That didn’t save. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !saving && onOpenChange(next)}
      title={`Approve the handoff of ${repairNumber}?`}
      description={`${request.requester.name} comes off the ticket. Its status doesn’t change.`}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} disabled={!canSave} onClick={() => void submit()}>
            Approve transfer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && <FormAlert message={error} />}
        <blockquote className="border-l-2 border-border pl-3 text-body text-muted-strong break-words">
          {request.reason.name}
          {request.note ? `: ${request.note}` : ''}
        </blockquote>
        <div className="flex flex-col gap-2">
          <label id={`${pickerId}-label`} htmlFor={pickerId} className="text-body font-medium">
            Who takes over{' '}
            {required ? (
              <span aria-hidden="true" className="text-destructive">*</span>
            ) : (
              <span className="font-normal text-muted-foreground">(optional)</span>
            )}
          </label>
          <Combobox
            id={pickerId}
            aria-labelledby={`${pickerId}-label`}
            options={options}
            value={replacement}
            onValueChange={(id) => setPicked(id === replacement ? '' : id)}
            placeholder={loading ? 'Loading mechanics' : required ? 'Pick a mechanic' : 'Nobody new'}
            searchPlaceholder="Search by name or email"
            emptyText="No mechanic matches."
          />
          {!required && (
            <p className="text-caption text-muted-foreground">
              {staying === 1 ? 'One other mechanic stays on the ticket.' : `${staying} other mechanics stay on the ticket.`}
            </p>
          )}
          {failed && (
            <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
              Couldn’t load mechanics.
              <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={retry}>
                Try again
              </Button>
            </p>
          )}
        </div>
      </div>
    </ResponsiveDialog>
  );
}
