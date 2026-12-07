import { useState, type FormEvent } from 'react';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api/errors';
import { updateSavedReport, type SavedReport } from '@/lib/api/reportsApi';

interface Props {
  report: SavedReport;
  onClose: () => void;
  onSaved: () => void;
}

/** Spec 0041, AC-27 and AC-29: a new name (3 to 80) and description (up to 200). */
export function RenameReportDialog({ report, onClose, onSaved }: Props) {
  const [name, setName] = useState(report.name);
  const [description, setDescription] = useState(report.description ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const valid = name.trim().length >= 3;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      await updateSavedReport(report.id, { lastUpdatedAt: report.updatedAt, name: name.trim(), description: description.trim() || null });
      onSaved();
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, 'The report was not renamed.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Rename report"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="rename-report" disabled={!valid || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <form id="rename-report" onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-name">Name</Label>
          <Input id="report-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="report-description">Description</Label>
          <Input id="report-description" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="text-small text-destructive">
            {error}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
