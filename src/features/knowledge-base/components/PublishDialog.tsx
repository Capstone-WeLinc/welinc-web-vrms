import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';

const NOTE_MAX = 300;

interface PublishDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The server's word on the note, such as an open Unsafe flag that makes it required. */
  error: string | null;
  saving: boolean;
  onPublish: (note: string) => void;
}

/** The optional "What changed" note of a publish (spec 0044, AC-26). */
export function PublishDialog({ open, onOpenChange, title, error, saving, onPublish }: PublishDialogProps) {
  const id = useId();
  const [note, setNote] = useState('');
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !saving && onOpenChange(next)}
      title={title}
      description="Mechanics see this version right away. Work already started keeps its checklist."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} onClick={() => onPublish(note.trim())}>
            Publish
          </Button>
        </>
      }
    >
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>What changed</FieldLabel>
        <Textarea id={id} rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
        {error && <FieldError errors={[{ message: error }]} />}
      </Field>
    </ResponsiveDialog>
  );
}
