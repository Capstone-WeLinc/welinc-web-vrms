import { useState } from 'react';
import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InitialsTile } from '@/components/ui/initials-tile';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useToast } from '../../../../context/toast';
import { getMechanicOpenTickets, type MechanicOpenTicket, type MechanicOption } from '../../../../lib/api/vrmsConfigApi';
import { useAvailableMechanics } from '../../hooks/useAvailableMechanics';
import { moveErrorText, moveTicket } from '../../lib/moveTicket';
import { reasonText, reassignAllToast, runOneByOne, suggestReassignments, takesOffText, tryLeftText, type RowResult } from '../../lib/reassignAll';
import { dueWords, workLine } from '../../lib/ticketRows';
import { MechanicPicker } from './MechanicPicker';
import { StepHeader } from './StepHeader';

type Pick = { mechanic: MechanicOption | null; reason: string };

interface ReassignAllStepProps {
  /** The person's open tickets, in the dialog's order. */
  tickets: MechanicOpenTicket[];
  /** The person's Mechanic row id, swapped out of each ticket. */
  personMechanicId: string;
  personName: string;
  /** Their auth user id: a retry rereads their tickets for fresh stale checks. */
  authUserId: string;
  Title: React.ElementType;
  onBack: () => void;
  onClose: () => void;
  /** While the saves run, the dialog holds Close, Esc and the scrim (AC-19). */
  onLockChange: (locked: boolean) => void;
  /** After any run: the list, the dialog and the workload reload. */
  onWorkChanged: () => void;
  /** Every marked ticket moved: back to the person. */
  onDone: () => void;
}

/**
 * Spec 0050, AC-18 and AC-19: one suggested mechanic per ticket over a fresh /available, each pick
 * changeable or set to Keep, then saved one ticket at a time with a result on each row.
 */
export function ReassignAllStep({ tickets, personMechanicId, personName, authUserId, Title, onBack, onClose, onLockChange, onWorkChanged, onDone }: ReassignAllStepProps) {
  const { showToast } = useToast();
  const { mechanics, failed, retry } = useAvailableMechanics();
  const [rows, setRows] = useState(tickets);
  const [picks, setPicks] = useState<Map<string, Pick> | null>(null);
  const [results, setResults] = useState<Record<string, RowResult | 'running'>>({});
  const [running, setRunning] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [progress, setProgress] = useState({ done: 0, of: 0 });

  // The suggestions are made once, when /available lands
  if (mechanics && picks === null) {
    setPicks(new Map(suggestReassignments(rows, mechanics, personMechanicId).map((s) => [s.ticketId, { mechanic: s.mechanic, reason: s.reason }])));
  }

  const ran = progress.of > 0;
  const marked = rows.filter((t) => picks?.get(t.id)?.mechanic && (results[t.id] as RowResult | undefined)?.kind !== 'moved');

  const setPick = (ticket: MechanicOpenTicket, mechanic: MechanicOption | null) => {
    setPicks((current) => {
      const next = new Map(current);
      if (!mechanic) {
        next.set(ticket.id, { mechanic: null, reason: `Stays on ${personName}` });
        return next;
      }
      const before = rows.slice(0, rows.indexOf(ticket)).filter((t) => next.get(t.id)?.mechanic?.id === mechanic.id).length;
      next.set(ticket.id, { mechanic, reason: reasonText(mechanic, ticket, before) });
      return next;
    });
    setEditing(null);
  };

  const run = async () => {
    if (running || !picks || marked.length === 0) return;
    setRunning(true);
    setEditing(null);
    onLockChange(true);
    let batch = marked;
    try {
      // A retry rereads their tickets, so each save carries the ticket as it is now
      if (ran) {
        const fresh = await getMechanicOpenTickets(authUserId).catch(() => null);
        if (fresh) {
          const byId = new Map(fresh.tickets.map((t) => [t.id, t]));
          batch = marked.flatMap((t) => (byId.has(t.id) ? [byId.get(t.id)!] : []));
          setRows((current) => current.filter((t) => byId.has(t.id)).map((t) => byId.get(t.id)!));
        }
      }
      // Someone else already took them off every ticket left
      if (batch.length === 0) {
        onLockChange(false);
        onWorkChanged();
        onDone();
        return;
      }
      setResults((r) => Object.fromEntries(Object.entries(r).filter(([id]) => !batch.some((t) => t.id === id))));
      setProgress({ done: 0, of: batch.length });
      const moved = await runOneByOne(
        batch,
        (t) => moveTicket(t, personMechanicId, picks.get(t.id)!.mechanic!.id),
        (err, t) => moveErrorText(err, t.repairNumber),
        (id, result) => {
          setResults((r) => ({ ...r, [id]: result }));
          setProgress((p) => ({ ...p, done: p.done + 1 }));
        },
        (id) => setResults((r) => ({ ...r, [id]: 'running' })),
      );
      const toast = reassignAllToast(personName, moved, batch.length);
      showToast(toast.text, toast.type);
      onWorkChanged();
      if (moved === batch.length) {
        onLockChange(false);
        onDone();
        return;
      }
      // Keep only the rows that still need a move on screen
      setRows((current) => current.filter((t) => batch.some((b) => b.id === t.id)));
      setRunning(false);
      onLockChange(false);
    } catch {
      setRunning(false);
      onLockChange(false);
    }
  };

  const shown = ran && !running ? rows.filter((t) => results[t.id] !== undefined && (results[t.id] as RowResult).kind !== 'moved') : rows;
  const left = shown.filter((t) => picks?.get(t.id)?.mechanic).length;

  return (
    <>
      <div className="px-6 pt-5 pb-4 max-md:px-4">
        <StepHeader
          backTo={personName}
          onBack={onBack}
          Title={Title}
          title={`Reassign all ${tickets.length} tickets`}
          subtitle="Suggested: whoever is free first, then this garage, then fewest open. Change any of them."
          onClose={onClose}
          locked={running}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 pb-4 max-md:px-4">
        {failed && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-body">
            Couldn’t load mechanics.
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              Try again
            </Button>
          </div>
        )}
        {!picks && !failed && (
          <div aria-busy="true" aria-label="Loading suggestions" className="flex flex-col gap-2">
            {rows.map((t) => (
              <Skeleton key={t.id} className="h-14 w-full" />
            ))}
          </div>
        )}
        {picks && (
          <ul className="flex flex-col divide-y divide-divider rounded-xl border">
            {shown.map((ticket) => (
              <ReassignAllRow
                key={ticket.id}
                ticket={ticket}
                pick={picks.get(ticket.id) ?? { mechanic: null, reason: 'No one available' }}
                result={results[ticket.id]}
                personName={personName}
                disabled={running}
                editing={editing === ticket.id}
                onEdit={() => setEditing((id) => (id === ticket.id ? null : ticket.id))}
                mechanics={mechanics}
                onPick={(m) => setPick(ticket, m)}
              />
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3 border-t px-6 py-4 max-md:px-4">
        <p role="status" className="min-w-0 flex-1 text-small text-muted-foreground">
          {running ? `Moved ${progress.done} of ${progress.of}…` : left > 0 ? takesOffText(personName, left) : `Nothing moves off ${personName}.`}
        </p>
        <div className="flex gap-2 max-md:w-full">
          <Button type="button" variant="outline" className="max-md:h-11 max-md:flex-1" disabled={running} onClick={onBack}>
            Cancel
          </Button>
          <Button type="button" className="max-md:h-11 max-md:flex-1" disabled={left === 0} loading={running} onClick={() => void run()}>
            {ran ? tryLeftText(left) : `Reassign ${left}`}
          </Button>
        </div>
      </div>
    </>
  );
}

function ReassignAllRow({ ticket, pick, result, personName, disabled, editing, onEdit, mechanics, onPick }: {
  ticket: MechanicOpenTicket;
  pick: Pick;
  result: RowResult | 'running' | undefined;
  personName: string;
  disabled: boolean;
  editing: boolean;
  onEdit: () => void;
  mechanics: MechanicOption[] | null;
  onPick: (mechanic: MechanicOption | null) => void;
}) {
  const line = workLine(ticket);
  const pickerId = `pick-${ticket.id}`;
  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className="flex items-start gap-3 max-sm:flex-col">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 max-sm:w-full">
          <span className="truncate text-body font-semibold text-foreground" title={line?.work ?? ticket.plateNumber}>
            {line?.work ?? ticket.plateNumber}
          </span>
          <span className="truncate text-small text-muted-foreground">
            {line && <>{ticket.plateNumber} · </>}
            <span className={cn(ticket.overdue && 'font-semibold text-destructive')}>{dueWords(ticket)}</span>
          </span>
        </div>
        <ArrowRight aria-hidden="true" className="mt-1 size-4 text-muted-foreground max-sm:hidden" />
        <div className="flex w-56 min-w-0 shrink-0 flex-col gap-1 max-sm:w-full">
          <button
            type="button"
            onClick={onEdit}
            disabled={disabled}
            aria-expanded={editing}
            aria-controls={pickerId}
            aria-label={`${ticket.repairNumber}: ${pick.mechanic ? `moves to ${pick.mechanic.name}` : `stays on ${personName}`}. Change`}
            className="flex min-h-9 items-center gap-2 rounded-lg border bg-card px-2 text-left text-body outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 max-md:min-h-11"
          >
            {pick.mechanic ? <InitialsTile name={pick.mechanic.name} className="size-6 text-caption" /> : null}
            <span className={cn('min-w-0 flex-1 truncate', pick.mechanic ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
              {pick.mechanic ? pick.mechanic.name : `Keep on ${personName}`}
            </span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
          <RowStatus pick={pick} result={result} />
        </div>
      </div>
      {editing && (
        <div id={pickerId} className="flex flex-col gap-2">
          <Button type="button" variant="outline" size="sm" className="self-start max-md:min-h-11" aria-pressed={!pick.mechanic} onClick={() => onPick(null)}>
            {!pick.mechanic && <Check aria-hidden="true" />}
            Keep on {personName}
          </Button>
          <MechanicPicker
            mechanics={mechanics}
            loadFailed={false}
            onRetry={() => undefined}
            ticket={ticket}
            pickedId={pick.mechanic?.id ?? null}
            onPick={(m) => onPick(m)}
          />
        </div>
      )}
    </li>
  );
}

function RowStatus({ pick, result }: { pick: Pick; result: RowResult | 'running' | undefined }) {
  if (result === 'running') return <span className="text-small text-muted-foreground">Moving…</span>;
  if (result?.kind === 'moved')
    return (
      <span className="inline-flex items-center gap-1 text-small font-semibold text-success">
        <Check aria-hidden="true" className="size-3.5" />
        Moved
      </span>
    );
  if (result?.kind === 'failed') return <span className="text-small font-medium text-destructive">{result.reason}</span>;
  return <span className="truncate text-small text-muted-foreground">{pick.reason}</span>;
}
