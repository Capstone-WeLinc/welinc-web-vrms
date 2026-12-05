import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { restoreVersion } from '../../../lib/api/knowledgeApi';

interface RestoreDialogProps {
  entryId: string;
  number: number;
  onClose: () => void;
  onRestored: () => void;
}

/** Restore publishes a new version copying an old one; the note is required (spec 0044, AC-18). */
export function RestoreDialog({ entryId, number, onClose, onRestored }: RestoreDialogProps) {
  const id = useId();
  const { showToast } = useToast();
  const [note, setNote] = useState(`Restored from v${number}`);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const restore = async () => {
    if (!note.trim()) {
      setError('Say why you restore it.');
      return;
    }
    setSaving(true);
    try {
      const result = await restoreVersion(entryId, number, note.trim());
      showToast(`Restored as v${result.version}`, 'success');
      onRestored();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Couldn’t restore this version.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && !saving && onClose()}
      title={`Restore v${number}?`}
      description="It is published as a new version. Mechanics see it right away."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} onClick={() => void restore()}>
            Restore
          </Button>
        </>
      }
    >
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={id}>What changed</FieldLabel>
        <Textarea id={id} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error ? true : undefined} />
        {error && <FieldError errors={[{ message: error }]} />}
      </Field>
    </ResponsiveDialog>
  );
}
