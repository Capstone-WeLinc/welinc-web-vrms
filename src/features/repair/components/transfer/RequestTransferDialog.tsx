import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Combobox } from '@/components/ui/combobox';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import type { TransferRequestBody } from '../../../../lib/api/transferApi';
import { guardedClose } from '../../hooks/useEditSession';
import { useTransferOptions } from '../../hooks/useTransferOptions';
import type { GarageRef } from '../../lib/mechanicOrder';
import { isOtherReason, TRANSFER_NOTE_MAX, transferNoteProblem } from '../../lib/transfer';

interface RequestTransferDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repairNumber: string;
  /** The ticket's garage, whose mechanics are listed first (spec 0046, AC-15). */
  garage?: GarageRef;
  /** The ticket's mechanics, the caller among them: none of them can be suggested. */
  onTicket: readonly string[];
  /** Resolve once sent (the page closes the dialog); throw to show the message here. */
  onSubmit: (body: TransferRequestBody) => Promise<void>;
}

/** Spec 0034, AC-2: ask to hand the ticket off, with a reason, a note and an optional suggestion. */
export function RequestTransferDialog({ open, onOpenChange, repairNumber, garage, onTicket, onSubmit }: RequestTransferDialogProps) {
  const reasonLabelId = useId();
  const noteId = useId();
  const pickerId = useId();
  const { loading, failed, retry, reasons, options } = useTransferOptions(open, onTicket, true, garage);
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');
  const [suggestedId, setSuggestedId] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reasonName = reasons.find((r) => r.id === reasonId)?.name;
  const noteProblem = transferNoteProblem(reasonName, note);
  const canSend = reasonId !== '' && noteProblem === null;
  const changed = reasonId !== '' || note.trim() !== '' || suggestedId !== '';
  const changeOpen = guardedClose(changed, saving, onOpenChange);

  const submit = async () => {
    setTouched(true);
    if (saving || !canSend) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        reasonId,
        note: note.trim() || undefined,
        suggestedMechanicId: suggestedId || undefined,
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'That didn’t send. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Hand off ${repairNumber}?`}
      description="A Chief Mechanic or Admin decides. You stay on the ticket, and it keeps its status, until then."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} disabled={!canSend} onClick={() => void submit()}>
            Request transfer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {error && <FormAlert message={error} />}
        {failed && (
          <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
            Couldn’t load the reasons and mechanics.
            <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={retry}>
              Try again
            </Button>
          </p>
        )}
        <div className="flex flex-col gap-2">
          <span id={reasonLabelId} className="text-body font-medium">
            Reason <span aria-hidden="true" className="text-destructive">*</span>
          </span>
          {loading ? (
            <p className="text-caption text-muted-foreground">Loading reasons</p>
          ) : (
            <ChoiceChipGroup aria-labelledby={reasonLabelId} value={reasonId} onValueChange={setReasonId} className="flex flex-wrap gap-2">
              {reasons.map((reason) => (
                <ChoiceChip key={reason.id} value={reason.id}>
                  {reason.name}
                </ChoiceChip>
              ))}
            </ChoiceChipGroup>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={noteId} className="text-body font-medium">
            Note{' '}
            {isOtherReason(reasonName) ? (
              <span aria-hidden="true" className="text-destructive">*</span>
            ) : (
              <span className="font-normal text-muted-foreground">(optional)</span>
            )}
          </label>
          <Textarea
            id={noteId}
            value={note}
            maxLength={TRANSFER_NOTE_MAX + 50}
            rows={3}
            aria-invalid={touched && noteProblem !== null}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          {touched && noteProblem && <p className="text-caption text-destructive">{noteProblem}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <label id={`${pickerId}-label`} htmlFor={pickerId} className="text-body font-medium">
            Suggest who takes over <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Combobox
            id={pickerId}
            aria-labelledby={`${pickerId}-label`}
            options={options}
            value={suggestedId}
            onValueChange={(id) => setSuggestedId(id === suggestedId ? '' : id)}
            placeholder={loading ? 'Loading mechanics' : 'No suggestion'}
            searchPlaceholder="Search by name or email"
            emptyText="No mechanic matches."
          />
        </div>
      </div>
    </ResponsiveDialog>
  );
}
