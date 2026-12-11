import { useState } from 'react';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { subscribeToReport, type Frequency, type ReportInfo } from '@/lib/api/reportsApi';
import { useAuthStore } from '@/store/authStore';
import { coversWords, FREQUENCY_LABELS, nextSendWords, sendTime, skipHelp } from '../lib/reports';

interface Props {
  report: Pick<ReportInfo, 'key' | 'title' | 'frequencies' | 'nextRuns' | 'dateBasis'>;
  /** A saved report is scheduled by its id; it follows the saved filters at each send */
  savedId?: string;
  /** A ready made report keeps the filters shown now (never the period) */
  filters?: Record<string, string>;
  /** What the dialog names: the saved name when saved */
  name?: string;
  onClose: () => void;
  onScheduled: () => void;
}

/** Spec 0041, AC-35: only the report's own frequencies, and whether to skip an empty one. */
export function ScheduleDialog({ report, savedId, filters, name, onClose, onScheduled }: Props) {
  const [frequency, setFrequency] = useState<Frequency>(report.frequencies[0]);
  const [skipWhenEmpty, setSkip] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const email = useAuthStore((s) => s.user?.email);
  const next = report.nextRuns?.[frequency];

  const schedule = async () => {
    setSaving(true);
    try {
      const made = await subscribeToReport(savedId ? { savedReportId: savedId, frequency, skipWhenEmpty } : { reportKey: report.key, filters, frequency, skipWhenEmpty });
      showToast(`Scheduled. Next one: ${sendTime(made.nextRunAt)}.`, 'success');
      onScheduled();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'The report was not scheduled.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Schedule this report"
      description={next ? `${name ?? report.title}.` : `${name ?? report.title}. Comes to your notifications and your email.`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={saving} onClick={() => void schedule()}>
            {saving ? 'Scheduling…' : 'Schedule'}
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
        <div className="text-small text-muted-foreground">
          <p>{coversWords(report, frequency)}</p>
          {next && (
            <p className="wrap-anywhere">
              Next: {nextSendWords(next)}, to {email ?? 'your email'} and your notifications.
            </p>
          )}
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor="skip-empty">Skip when there's nothing to report</Label>
            {/* QA: say what the switch does */}
            <p id="skip-empty-help" className="text-small text-muted-foreground">
              {skipHelp(frequency)}
            </p>
          </div>
          <Switch id="skip-empty" aria-describedby="skip-empty-help" checked={skipWhenEmpty} onCheckedChange={setSkip} />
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
