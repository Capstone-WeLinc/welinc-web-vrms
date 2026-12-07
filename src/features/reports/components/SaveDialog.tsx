import { useState, type FormEvent } from 'react';
import { ResponsiveDialog } from '@/components/shared/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { getApiErrorMessage } from '@/lib/api/errors';
import { createSavedReport, type SavedQuery, type SavedReport } from '@/lib/api/reportsApi';

interface Props {
  reportKey: string;
  query: SavedQuery;
  initialName?: string;
  /** Sharing needs reports.manage? No: any saver may share their own (AC-28) */
  onClose: () => void;
  onSaved: (saved: SavedReport) => void;
}

/** Spec 0041, Save dialog: Name (3 to 80), Description (up to 200) and the share switch. */
export function SaveDialog({ reportKey, query, initialName = '', onClose, onSaved }: Props) {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState('');
  const [shared, setShared] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const valid = name.trim().length >= 3 && name.trim().length <= 80;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      onSaved(await createSavedReport({ reportKey, ...query, name: name.trim(), description: description.trim() || null, shared }));
    } catch (err) {
      setError(getApiErrorMessage(err, 'The report was not saved.'));
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Save this report"
      description="Keeps these filters, columns and sort. A period like This month stays relative."
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="save-report" disabled={!valid || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <form id="save-report" onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="save-name">Name</Label>
          <Input id="save-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="save-description">Description (optional)</Label>
          <Textarea id="save-description" value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} rows={2} />
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <Label htmlFor="save-shared">Share with everyone</Label>
            <p className="text-small text-muted-strong">Everyone who can open Reports will see it. Only you and admins can change it.</p>
          </div>
          <Switch id="save-shared" checked={shared} onCheckedChange={setShared} />
        </div>
        {error && (
          <p role="alert" className="text-small text-error">
            {error}
          </p>
        )}
      </form>
    </ResponsiveDialog>
  );
}
