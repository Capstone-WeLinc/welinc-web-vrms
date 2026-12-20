import { useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FieldRequiredNote } from '@/components/ui/field';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { guardedClose } from '../hooks/useEditSession';
import { reasonField } from '../lib/ticketEdits';
import { EditReasonField } from './edit/EditReasonField';

const schema = z.object({ reason: reasonField(true) });
type Values = z.infer<typeof schema>;

interface RemovePhotoReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Returns an inline error message to keep in the dialog, or null when handled. */
  onRemove: (reason: string) => Promise<string | null>;
  /** Spec 0052, AC-29: a photo from the VMMS inspection, which asks on an open ticket too. */
  fromVmms?: boolean;
}

/**
 * An After photo added since a closed ticket was unlocked: Remove asks why, like every edit on an
 * unlocked closed ticket (spec 0019, AC-3), and the reason becomes the activity note.
 */
export function RemovePhotoReasonDialog({ open, onOpenChange, onRemove, fromVmms = false }: RemovePhotoReasonDialogProps) {
  const formId = useId();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: { reason: '' } });

  const changeOpen = guardedClose(isDirty, isSubmitting, onOpenChange);
  const submit = async (values: Values) => {
    setFormError(null);
    const error = await onRemove(values.reason.trim());
    if (error) setFormError(error);
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title="Remove this photo?"
      description={
        fromVmms
          ? 'It came with the VMMMS inspection. It disappears from the ticket and the referral for everyone.'
          : 'It was added after this ticket was unlocked. It disappears from the ticket for everyone.'
      }
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={isSubmitting} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="destructive" size="touch" className="md:h-10 md:text-body" loading={isSubmitting}>
            Remove
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit(submit)} className="flex flex-col gap-5">
        <FieldRequiredNote />
        {formError && <FormAlert message={formError} />}
        {fromVmms ? <EditReasonField control={control} label="Reason" why="It shows in the ticket’s Activity." /> : <EditReasonField control={control} />}
      </form>
    </ResponsiveDialog>
  );
}
