import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '../../../context/toast';
import { AI_FLAG_REASONS, flagSuggestion, unflagSuggestion, type AiFlagReason, type AiSuggestion } from '../../../lib/api/aiApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { formatHours, formatPeso } from '../../../lib/utils/format';
import { useDraftWithAi } from '../../knowledge-base/hooks/useDraftWithAi';
import { useShownSuggestion } from '../hooks/useAiSuggestions';

/** Flag the AI part, inside the panel it sits in: a reason, and a note that Other needs (spec 0042, AC-27). */
function AiFlag({ suggestion, onChanged }: { suggestion: AiSuggestion; onChanged: () => void }) {
  const id = useId();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<AiFlagReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const trimmed = note.trim();
  const short = trimmed.length < 5 && (reason === 'OTHER' || trimmed.length > 0);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
      setOpen(false);
      onChanged();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t send that. Try again.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (suggestion.myFlag) {
    return (
      <p className="flex items-center gap-2 text-caption text-muted-foreground">
        You flagged this.
        <Button type="button" variant="link" size="sm" className="px-0" disabled={busy} onClick={() => void run(() => unflagSuggestion(suggestion.id))}>
          Undo
        </Button>
      </p>
    );
  }
  if (!open) {
    return (
      <Button type="button" variant="link" size="sm" className="self-start px-0" onClick={() => setOpen(true)}>
        Flag
      </Button>
    );
  }
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-caption font-medium text-muted-foreground">What is wrong?</legend>
      <div className="flex flex-wrap gap-x-4">
        {AI_FLAG_REASONS.map((r) => (
          <label key={r.value} className="flex min-h-11 items-center gap-2 text-body md:min-h-9">
            <input type="radio" name={`${id}-reason`} className="size-4 accent-primary" checked={reason === r.value} onChange={() => setReason(r.value)} />
            {r.label}
          </label>
        ))}
      </div>
      <Textarea aria-label="Note" placeholder={reason === 'OTHER' ? 'Note' : 'Note (optional)'} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex gap-2">
        <Button type="button" size="sm" loading={busy} disabled={!reason || short} onClick={() => void run(() => flagSuggestion(suggestion.id, reason!, trimmed || undefined))}>
          Send
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </fieldset>
  );
}

const hiddenText = (hidden: 'SAFETY' | 'REVIEW') => (hidden === 'SAFETY' ? 'AI notes hidden after a safety flag' : 'AI notes hidden after a review');

/** The AI's notes on a known fix, folded to one line until opened. */
export function AiNotes({ suggestion, onChanged }: { suggestion: AiSuggestion; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  if (suggestion.hidden) return <p className="text-caption text-muted-foreground">{hiddenText(suggestion.hidden)}</p>;
  const { notes } = suggestion;
  if (notes.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="link" size="sm" className="self-start px-0" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {notes.length === 1 ? 'AI note, 1' : `AI notes, ${notes.length}`}
      </Button>
      {open && (
        <>
          <ul className="flex flex-col divide-y divide-divider">
            {notes.map((note, i) => (
              <li key={i} className="py-1 text-body break-words text-foreground">
                <span className="mr-2 text-caption font-semibold text-muted-foreground">AI note</span>
                {note}
              </li>
            ))}
          </ul>
          <AiFlag suggestion={suggestion} onChanged={onChanged} />
        </>
      )}
    </div>
  );
}

function List({ title, rows }: { title: string; rows: string[] }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h4 className="text-body font-semibold text-foreground">{title}</h4>
      <ul className="list-disc pl-5 text-body break-words text-foreground">
        {rows.map((row, i) => (
          <li key={i}>{row}</li>
        ))}
      </ul>
    </div>
  );
}

interface GuessProps {
  issueId: string;
  suggestion: AiSuggestion;
  records: boolean;
  onChanged: () => void;
  /** A closed issue, for someone who edits guides: the guess can start a draft guide (spec 0042, AC-20). */
  draftable?: boolean;
}

function DraftFromIssue({ issueId }: { issueId: string }) {
  const { drafting, draft } = useDraftWithAi();
  return (
    <Button type="button" variant="outline" size="sm" className="self-start" loading={drafting} onClick={() => void draft([issueId])}>
      Draft with AI
    </Button>
  );
}

function GuessBody({ issueId, suggestion, records, onChanged, draftable }: GuessProps) {
  useShownSuggestion(issueId, suggestion, records);
  const { guess, hidden } = suggestion;
  if (hidden) return <p className="text-body text-muted-foreground">{hiddenText(hidden)}</p>;
  if (!guess) return null;
  return (
    <>
      <p className="text-caption font-semibold text-muted-foreground">AI guess, check it</p>
      <List title="Likely causes" rows={guess.causes} />
      <List title="Parts" rows={guess.parts.map((p) => (p.estCostPhp == null ? p.partName : `${p.partName}, about ${formatPeso(p.estCostPhp)}`))} />
      {guess.hours != null && <p className="text-body text-foreground tabular-nums">About {formatHours(guess.hours)}</p>}
      {guess.safetyNote && <p className="rounded-lg bg-warning-bg px-3 py-2 text-body whitespace-pre-line text-warning-text">{guess.safetyNote}</p>}
      {draftable && <DraftFromIssue issueId={issueId} />}
      <AiFlag suggestion={suggestion} onChanged={onChanged} />
    </>
  );
}

/** An issue no guide covers: the AI's guess behind its own tag. It has no Use button. */
export function AiGuess(props: GuessProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-11 md:h-8">
          AI guess
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="AI guess" className="flex max-h-96 w-80 flex-col gap-3 overflow-y-auto sm:w-96">
        <GuessBody {...props} />
      </PopoverContent>
    </Popover>
  );
}
