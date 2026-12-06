import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { FEEDBACK_REASONS, sendFeedback, type FeedbackKind, type FeedbackReason } from '../../../lib/api/knowledgeApi';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entryId: string;
  entryName: string;
  kind: FeedbackKind;
  /** Required for Not followed: the issue the guide is linked to. */
  issueId?: string;
}

/** Flag a guide, or say why it wasn't followed: one reason, an optional note (AC-31, AC-33). */
export function FeedbackDialog({ open, onOpenChange, entryId, entryName, kind, issueId }: FeedbackDialogProps) {
  const formId = useId();
  const { showToast } = useToast();
  const [reason, setReason] = useState<FeedbackReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const flag = kind === 'FLAG';
  const reasons = FEEDBACK_REASONS.filter((r) => flag || r.value !== 'UNSAFE');
  const trimmed = note.trim();
  const noteProblem = reason === 'OTHER' && trimmed.length < 5 ? 'Say what is wrong (5 to 300 characters).' : trimmed.length > 0 && trimmed.length < 5 ? 'Write at least 5 characters, or leave it empty.' : null;

  const send = async () => {
    if (!reason || noteProblem) return;
    setBusy(true);
    setError(null);
    try {
      await sendFeedback({ entryId, kind, reason, note: trimmed || undefined, issueId });
      showToast(flag ? 'Thanks, the editors will see your flag.' : 'Thanks, we noted it.', 'success');
      setReason(null);
      setNote('');
      onOpenChange(false);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Couldn’t send that. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      title={flag ? 'Flag this guide' : 'Say why you didn’t follow it'}
      description={entryName}
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={busy} onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="touch" className="md:h-10 md:text-body" loading={busy} disabled={!reason || !!noteProblem}>
            Send
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="flex flex-col gap-4"
      >
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-caption font-medium text-muted-foreground">Reason</legend>
          {reasons.map((r) => (
            <label key={r.value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-body hover:bg-muted/50 md:min-h-9">
              <input type="radio" name={`${formId}-reason`} className="size-4 accent-primary" checked={reason === r.value} onChange={() => setReason(r.value)} />
              {r.label}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${formId}-note`} className="text-caption font-medium text-muted-foreground">
            Note {reason === 'OTHER' ? '' : '(optional)'}
          </label>
          <Textarea id={`${formId}-note`} rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} className="text-base-input md:text-body" />
          {noteProblem && trimmed.length > 0 && <p className="text-caption text-destructive">{noteProblem}</p>}
        </div>
        {error && <FormAlert message={error} />}
      </form>
    </ResponsiveDialog>
  );
}
