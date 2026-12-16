import { useEffect, useId, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ChoiceChip, ChoiceChipGroup } from '@/components/ui/choice-chip';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormAlert } from '../../../../components/shared/FormAlert';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../../lib/api/errors';
import { getHoldReasons, type HoldReason, type StartHoldBody } from '../../../../lib/api/holdsApi';
import { guardedClose } from '../../hooks/useEditSession';
import { usePartsList } from '../../hooks/usePartsList';
import {
  expectedAtError,
  HOLD_NOTE_MAX,
  holdDateFrom,
  needsNote,
  needsParts,
  PART_NAME_MAX,
  PART_QTY_MAX,
  PART_SUPPLIER_MAX,
  partRowError,
  partsPayload,
  type HoldPartDraft,
} from '../../lib/hold';
import { PartNameInput } from '../PartNameInput';
import { HoldDateField, type HoldDateValue } from './HoldDateField';

interface PutOnHoldDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  repairNumber: string;
  /** An approver's hold is confirmed at once (AC-6); the words say so. */
  approver: boolean;
  /** Resolve once sent (the page closes the dialog); throw to show the message here. */
  onSubmit: (body: Omit<StartHoldBody, 'lastUpdatedAt'>) => Promise<void>;
}

let rowSeq = 0;
const newRow = (): HoldPartDraft => ({ key: `part-${++rowSeq}`, name: '', quantity: '1', supplier: '' });

/** Spec 0049, AC-17: put an In progress ticket on hold with a reason, a date, parts and a note. */
export function PutOnHoldDialog({ open, onOpenChange, repairNumber, approver, onSubmit }: PutOnHoldDialogProps) {
  const reasonLabelId = useId();
  const noteId = useId();
  const partsLabelId = useId();
  const [reasons, setReasons] = useState<HoldReason[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reasonId, setReasonId] = useState('');
  const [date, setDate] = useState<HoldDateValue>({ day: '', time: '08:00' });
  const [rows, setRows] = useState<HoldPartDraft[]>(() => [newRow()]);
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The rules' "now" is when the dialog opened; the server checks again with its own clock
  const [now] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getHoldReasons()
      .then((list) => {
        if (!cancelled) {
          setReasons(list);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [open, attempt]);

  const reason = reasons?.find((r) => r.id === reasonId);
  const parts = needsParts(reason?.code);
  const partsList = usePartsList(open && parts);
  const noteRequired = needsNote(reason?.code);
  const expected = holdDateFrom(date);
  const dateProblem = expectedAtError(expected, now);
  const rowProblems = parts ? rows.map(partRowError) : [];
  const noteProblem =
    note.trim().length > HOLD_NOTE_MAX
      ? `At most ${HOLD_NOTE_MAX} characters.`
      : noteRequired && !note.trim()
        ? 'Say what the ticket waits for.'
        : null;
  const canSend = reasonId !== '' && !dateProblem && noteProblem === null && rowProblems.every((p) => p === null);
  const changed = reasonId !== '' || date.day !== '' || note.trim() !== '' || rows.some((r) => r.name.trim() !== '');
  const changeOpen = guardedClose(changed, saving, onOpenChange);

  const setRow = (key: string, patch: Partial<HoldPartDraft>) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = async () => {
    setTouched(true);
    if (saving || !canSend || !expected) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        reasonId,
        note: note.trim() || undefined,
        expectedAt: expected.toISOString(),
        parts: parts ? partsPayload(rows) : [],
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'That didn’t go through. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => void changeOpen(next)}
      title={`Put ${repairNumber} on hold?`}
      description={
        approver
          ? 'Every clock on the ticket stops and its due date waits with the hold.'
          : 'Every clock on the ticket stops and its due date waits with the hold. A Chief Mechanic confirms it.'
      }
      footer={
        <>
          <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" disabled={saving} onClick={() => void changeOpen(false)}>
            Cancel
          </Button>
          <Button type="button" size="touch" className="md:h-10 md:text-body" loading={saving} disabled={!canSend} onClick={() => void submit()}>
            Put on hold
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {error && <FormAlert message={error} />}
        <div className="flex flex-col gap-2">
          <span id={reasonLabelId} className="text-body font-medium">
            Reason <span aria-hidden="true" className="text-destructive">*</span>
          </span>
          {failed ? (
            <p className="flex flex-wrap items-center gap-2 text-caption text-destructive">
              Couldn’t load the reasons.
              <Button type="button" variant="link" size="sm" className="h-auto min-h-11 px-0 md:min-h-0" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </Button>
            </p>
          ) : !reasons ? (
            <p className="text-caption text-muted-foreground">Loading reasons</p>
          ) : (
            <ChoiceChipGroup aria-labelledby={reasonLabelId} value={reasonId} onValueChange={setReasonId} className="flex flex-wrap gap-2">
              {reasons.map((r) => (
                <ChoiceChip key={r.id} value={r.id}>
                  {r.name}
                </ChoiceChip>
              ))}
            </ChoiceChipGroup>
          )}
        </div>

        <HoldDateField label="Expected back to work" now={now} value={date} onChange={setDate} error={touched || date.day ? dateProblem : null} />

        {parts && (
          <div role="group" aria-labelledby={partsLabelId} className="flex flex-col gap-2">
            <span id={partsLabelId} className="text-body font-medium">
              Parts it waits for <span aria-hidden="true" className="text-destructive">*</span>
            </span>
            <ul className="flex flex-col gap-3">
              {rows.map((row, i) => {
                const problem = touched ? rowProblems[i] : null;
                return (
                  <li key={row.key} className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="flex min-w-0 flex-1 basis-40 flex-col gap-1">
                        <PartNameInput
                          value={{ text: row.name, partId: row.partId }}
                          parts={partsList}
                          onValueChange={(next) => setRow(row.key, { name: next.text, partId: next.partId })}
                          placeholder="Part name"
                          aria-label={`Part ${i + 1} name`}
                          maxLength={PART_NAME_MAX + 20}
                          aria-invalid={problem !== null && problem !== undefined}
                          className="h-11 md:h-9"
                        />
                      </div>
                      <Input
                        value={row.quantity}
                        onChange={(e) => setRow(row.key, { quantity: e.target.value })}
                        inputMode="numeric"
                        aria-label={`Part ${i + 1} quantity`}
                        maxLength={String(PART_QTY_MAX).length}
                        className="h-11 w-16 tabular-nums md:h-9"
                      />
                      <Input
                        value={row.supplier}
                        onChange={(e) => setRow(row.key, { supplier: e.target.value })}
                        placeholder="Supplier (optional)"
                        aria-label={`Part ${i + 1} supplier`}
                        maxLength={PART_SUPPLIER_MAX + 20}
                        className="h-11 min-w-0 flex-1 basis-32 md:h-9"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0 md:size-9"
                        aria-label={`Remove part ${i + 1}`}
                        disabled={rows.length === 1}
                        onClick={() => setRows((list) => list.filter((r) => r.key !== row.key))}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                    {problem && <p className="text-caption text-destructive">{problem}</p>}
                  </li>
                );
              })}
            </ul>
            <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setRows((list) => [...list, newRow()])}>
              <Plus aria-hidden="true" />
              Add a part
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor={noteId} className="text-body font-medium">
            Note{' '}
            {noteRequired ? (
              <span aria-hidden="true" className="text-destructive">*</span>
            ) : (
              <span className="font-normal text-muted-foreground">(optional)</span>
            )}
          </label>
          <Textarea
            id={noteId}
            value={note}
            maxLength={HOLD_NOTE_MAX + 50}
            rows={3}
            aria-invalid={touched && noteProblem !== null}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          {touched && noteProblem && <p className="text-caption text-destructive">{noteProblem}</p>}
        </div>
      </div>
    </ResponsiveDialog>
  );
}
