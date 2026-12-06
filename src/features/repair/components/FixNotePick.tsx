import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { chooseFixNote, type FixNoteChoice } from '../../../lib/api/repairApi';
import { formatDateTime } from '../../../lib/utils/format';
import type { FixNote } from '../../../types';

const POLL_MS = 5000;
const POLL_TIMES = 24;
const MIN = 5;
const MAX = 500;
const KEPT: Partial<Record<FixNote['tidyState'], string>> = { USED: 'AI wording used', EDITED: 'Edited', ORIGINAL_KEPT: 'Original kept' };

/**
 * The verifier's pick under "What fixed it": the AI wording, an edit, or the original (spec 0042,
 * AC-22). It never blocks sign off and can be changed later.
 */
export function FixNotePick({ ticketId, issueId, note, onSaved }: { ticketId: string; issueId: string; note: FixNote; onSaved: () => void }) {
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<FixNoteChoice | null>(null);
  const waiting = note.tidyState === 'WAITING';

  // The tidy lands without moving the ticket's updatedAt, so the live refresh never brings it
  const [polls, setPolls] = useState(0);
  useEffect(() => {
    if (!waiting || polls >= POLL_TIMES) return;
    const timer = setTimeout(() => {
      setPolls((n) => n + 1);
      onSaved();
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [waiting, polls, onSaved]);

  const choose = async (choice: FixNoteChoice, value?: string) => {
    setBusy(choice);
    try {
      await chooseFixNote(ticketId, issueId, choice, value);
      setEditing(false);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t save that choice.'), 'error');
    } finally {
      setBusy(null);
      onSaved();
    }
  };

  const trimmed = text.trim();
  return (
    <div className="flex flex-col gap-2">
      {note.tidy && (
        <p className="break-words text-foreground">
          <span className="mr-2 text-caption font-semibold text-muted-foreground">AI wording</span>
          {note.tidy}
        </p>
      )}
      {waiting && <p className="text-caption text-muted-foreground">Tidying…</p>}
      {note.tidyState === 'FAILED' && <p className="text-caption text-muted-foreground">Couldn’t tidy</p>}
      {note.checked != null && (
        <p className="text-caption text-muted-foreground tabular-nums">
          {KEPT[note.tidyState] ?? 'Checked'}
          {note.checkedBy?.name && ` by ${note.checkedBy.name}`}
          {note.checkedAt && `, ${formatDateTime(note.checkedAt)}`}
          {note.tidyState === 'EDITED' && <span className="block text-body whitespace-pre-line text-foreground">{note.checked}</span>}
        </p>
      )}
      {editing ? (
        <div className="flex flex-col gap-2">
          <Textarea aria-label="Fix note" rows={3} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex gap-2">
            <Button type="button" size="sm" loading={busy === 'EDIT'} disabled={trimmed.length < MIN || busy !== null} onClick={() => void choose('EDIT', trimmed)}>
              Save
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={busy !== null} onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {note.tidy && (
            <Button type="button" variant="outline" size="sm" loading={busy === 'USE'} disabled={busy !== null} onClick={() => void choose('USE')}>
              Use
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => {
              setText(note.checked ?? note.tidy ?? note.original ?? '');
              setEditing(true);
            }}
          >
            Edit
          </Button>
          <Button type="button" variant="ghost" size="sm" loading={busy === 'ORIGINAL'} disabled={busy !== null} onClick={() => void choose('ORIGINAL')}>
            Keep original
          </Button>
        </div>
      )}
    </div>
  );
}
