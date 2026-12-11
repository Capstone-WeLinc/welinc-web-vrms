import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { toManilaDayAndTime } from '../../new-ticket/logic';
import { guardedClose } from '../../hooks/useEditSession';
import { expectedAtError, HOLD_REASON_MAX, HOLD_REASON_MIN, holdDateFrom } from '../../lib/hold';
import { HoldDateField, type HoldDateValue } from './HoldDateField';

interface ChangeHoldDateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The hold's current expected date and its start (the 60 day limit counts from the start). */
  expectedAt: string;
  startedAt: string;
  onSubmit: (body: { expectedAt: string; reason: string }) => Promise<void>;
}

/** Spec 0049, AC-13: a new expected date with a reason; the due date moves with it. */
export function ChangeHoldDateDialog({ open, onOpenChange, expectedAt, startedAt, onSubmit }: ChangeHoldDateDialogProps) {
  const reasonId = useId();
  const [now] = useState(() => new Date());
  const [initial] = useState<HoldDateValue>(() => toManilaDayAndTime(new Date(expectedAt)));
  const [date, setDate] = useState<HoldDateValue>(initial);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expected = holdDateFrom(date);
  // After now, and at most 60 days after the hold's start (AC-5, AC-13)
  const start = new Date(startedAt);
  const dateProblem =
    expectedAtError(expected, now) ?? (expected && expectedAtError(expected, start) ? 'Pick a date within 60 days of the hold’s start.' : null);
  const unchanged = date.day === initial.day && date.time === initial.time;
  const text = reason.trim();
  const reasonProblem =
    text.length < HOLD_REASON_MIN ? 'Say why the date moves.' : text.length > HOLD_REASON_MAX ? `At most ${HOLD_REASON_MAX} characters.` : null;
  const canSend = !unchanged && !dateProblem && !reasonProblem;
  const changeOpen = guardedClose(!unchanged || text !== '', saving, onOpenChange);

  const submit = async () => {
    setTouched(true);
    if (saving || !canSend || !expected) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ expectedAt: expected.toISOString(), reason: text });
    } catch (err) {
      setError(getApiErrorMessage(err, 'That didn’t save. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title="Change the hold’s date?"
      description="The due date moves with it, and BMS sees the new date."
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} disabled={!canSend} onClick={() => void submit()}>
            Change date
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {error && <FormAlert message={error} />}
        <HoldDateField label="Expected back to work" now={now} value={date} onChange={setDate} error={unchanged ? null : dateProblem} />
        <div className="flex flex-col gap-2">
          <label htmlFor={reasonId} className="text-body font-medium">
            Why <span aria-hidden="true" className="text-destructive">*</span>
          </label>
          <Textarea
            id={reasonId}
            value={reason}
            rows={3}
            maxLength={HOLD_REASON_MAX + 50}
            aria-invalid={touched && reasonProblem !== null}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          {touched && reasonProblem && <p className="text-caption text-destructive">{reasonProblem}</p>}
        </div>
      </div>
    </ResponsiveDialog>
  );
}
