import { useEffect, useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSaveBarShown } from '@/components/ui/save-bar';

const NOTE_MAX = 500;

/** The unsaved changes bar along the bottom of the Settings page: what changed, an optional note, Discard and Save. */
export function UnsavedBar({
  count,
  summary,
  invalid,
  note,
  onNote,
  saving,
  onDiscard,
  onSave,
}: {
  count: number;
  summary: string;
  invalid: boolean;
  note: string;
  onNote: (note: string) => void;
  saving: boolean;
  onDiscard: () => void;
  onSave: () => void;
}) {
  const noteId = useId();

  // Toasts sit higher while a bar shows, so they never cover Save
  useEffect(() => {
    useSaveBarShown.setState((state) => ({ shown: state.shown + 1 }));
    return () => useSaveBarShown.setState((state) => ({ shown: state.shown - 1 }));
  }, []);

  return (
    <div
      role="region"
      aria-label="Unsaved changes"
      className="flex flex-col gap-3 border-t border-border bg-card px-4 py-3 md:px-8 lg:flex-row lg:items-center xl:px-12"
    >
      <p className="flex min-w-0 flex-1 items-start gap-2.5 text-body text-muted-foreground" aria-live="polite">
        <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-highlight" />
        <span className="min-w-0 wrap-anywhere">
          <span className="font-medium text-foreground">{count === 0 ? 'Not ready to save' : `${count} unsaved ${count === 1 ? 'change' : 'changes'}`}</span> {summary}
        </span>
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Label htmlFor={noteId} className="sr-only">
          Note (optional)
        </Label>
        <Input id={noteId} value={note} maxLength={NOTE_MAX} placeholder="Why this change? (optional)" onChange={(event) => onNote(event.target.value)} className="sm:flex-1 lg:w-64 lg:flex-none" />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button type="button" variant="ghost" className="h-11 md:h-10" onClick={onDiscard} disabled={saving}>
            Discard
          </Button>
          <Button type="button" className="h-11 md:h-10" onClick={onSave} loading={saving} disabled={invalid || count === 0}>
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
}
