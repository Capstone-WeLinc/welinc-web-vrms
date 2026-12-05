import { useState } from 'react';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { subscribeToReport, type Frequency, type ReportInfo } from '@/lib/api/reportsApi';
import { FREQUENCY_COVERS, FREQUENCY_LABELS, sendTime } from '../lib/reports';

interface Props {
  report: ReportInfo;
  onClose: () => void;
  onSubscribed: () => void;
}

/** Spec 0041, AC-35: only the report's own frequencies, and whether to skip an empty one. */
export function SubscribeDialog({ report, onClose, onSubscribed }: Props) {
  const [frequency, setFrequency] = useState<Frequency>(report.frequencies[0]);
  const [skipWhenEmpty, setSkip] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const subscribe = async () => {
    setSaving(true);
    try {
      const made = await subscribeToReport({ reportKey: report.key, frequency, skipWhenEmpty });
      showToast(`Subscribed. Next one: ${sendTime(made.nextRunAt)}.`, 'success');
      onSubscribed();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'You were not subscribed.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Subscribe to ${report.title}`}
      description="Comes to your notifications and your email."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving} onClick={() => void subscribe()}>
            {saving ? 'Subscribing…' : 'Subscribe'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ChoiceChipGroup aria-label="How often" value={frequency} onValueChange={(v) => setFrequency(v as Frequency)}>
          {report.frequencies.map((f) => (
            <ChoiceChip key={f} value={f}>
              {FREQUENCY_LABELS[f]}
            </ChoiceChip>
          ))}
        </ChoiceChipGroup>
        <p className="text-small text-muted-foreground">{FREQUENCY_COVERS[frequency]}</p>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="skip-empty">Skip when there's nothing to report</Label>
          <Switch id="skip-empty" checked={skipWhenEmpty} onCheckedChange={setSkip} />
        </div>
        {error && (
          <p role="alert" className="text-small text-destructive">
            {error}
          </p>
        )}
      </div>
    </ResponsiveDialog>
  );
}
