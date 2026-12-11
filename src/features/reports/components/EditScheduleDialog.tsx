import { useState } from 'react';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { updateSubscription, type Subscription } from '@/lib/api/reportsApi';
import {
  DEFAULT_SEND_TIME,
  FREQUENCY_LABELS,
  scheduleBody,
  scheduleProblem,
  scheduleWords,
  sendTime,
  startingChoice,
  type ScheduleChoice,
} from '../lib/reports';
import { ScheduleWhen } from './ScheduleWhen';

interface Props {
  item: Subscription;
  onClose: () => void;
  onSaved: () => void;
}

/** QA Dec 2026: change a schedule's days and send time from the Scheduled list. */
export function EditScheduleDialog({ item, onClose, onSaved }: Props) {
  // The list's sendTime is the time it goes out; when it isn't the schedule's own, it is the default
  const defaultTime = item.customTime ? DEFAULT_SEND_TIME : (item.sendTime ?? DEFAULT_SEND_TIME);
  const [choice, setChoice] = useState<ScheduleChoice>(() => startingChoice(item.frequency, item, item.sendTime ?? DEFAULT_SEND_TIME));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const problem = scheduleProblem(item.frequency, choice);

  const save = async () => {
    if (problem) return;
    setSaving(true);
    try {
      const body = scheduleBody(item.frequency, choice, defaultTime, item.customTime === true);
      const updated = await updateSubscription(item.id, body);
      showToast(`Schedule changed. Next one: ${sendTime(updated.nextRunAt)}.`, 'success');
      onSaved();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'The schedule was not changed.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Change days and time"
      description={`${item.name}, ${FREQUENCY_LABELS[item.frequency].toLowerCase()}.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving || problem !== null} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ScheduleWhen frequency={item.frequency} value={choice} onChange={setChoice} idPrefix="edit-schedule" />
        <p className="text-small text-muted-foreground">{problem ?? `${scheduleWords(item.frequency, choice)}, Philippine time.`}</p>
        {error && (
          <p role="alert" className="text-small text-destructive">
            {error}
          </p>
        )}
      </div>
    </ResponsiveDialog>
  );
}
