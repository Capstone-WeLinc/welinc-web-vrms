import { useState } from 'react';
import { Pencil, Plus, TimerOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { MoreMenu } from '../../../components/shared/MoreMenu';
import { useToast } from '../../../context/toast';
import {
  addTicketTimeEntry,
  editTicketTimeEntry,
  removeTicketTimeEntry,
  stopTicketTimeEntry,
} from '../../../lib/api/repairApi';
import type { MechanicAssignment, RepairTicket, TicketTimeEntry, TicketTimeLog } from '../../../types';
import {
  canManageTimeEntries,
  classifyTimeError,
  entryActions,
  pickableMechanicsForTime,
  viewerMechanicId,
} from '../lib/timeCorrections';
import {
  entryMarkLabels,
  entryRemovedLabel,
  entryShownSeconds,
  formatEntrySpan,
  formatLogged,
  groupEntriesByDay,
} from '../lib/timeLog';
import { AddTimeEntryDialog, EditTimeEntryDialog, TimeEntryReasonDialog } from './TimeEntryDialogs';

type DialogSession =
  | { kind: 'add'; n: number; open: boolean; mechanics: MechanicAssignment[] }
  | { kind: 'edit' | 'stop' | 'remove'; n: number; open: boolean; entry: TicketTimeEntry };

interface TimeEntriesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timeLog: TicketTimeLog;
  ticket?: Pick<RepairTicket, 'id' | 'status' | 'isUnlocked' | 'mechanics'>;
  readOnly?: boolean;
  onReload?: () => Promise<void> | void;
}

/**
 * Spec 0039, AC-27 and AC-31: sheet listing every time log entry on the ticket, newest first,
 * grouped by Manila calendar day with plain words for marks and struck-through removed rows.
 * Holders of `ticket.time.manage` on an editable ticket get chief correction controls.
 */
export function TimeEntriesSheet({ open, onOpenChange, timeLog, ticket, readOnly = false, onReload }: TimeEntriesSheetProps) {
  const { showToast } = useToast();
  const [session, setSession] = useState<DialogSession | null>(null);
  const groups = groupEntriesByDay(timeLog.entries);
  const canManage = canManageTimeEntries(timeLog, ticket, readOnly);
  const myMechanicId = viewerMechanicId(timeLog);
  const pickableMechanics = canManage ? pickableMechanicsForTime(ticket?.mechanics, myMechanicId) : [];

  const openAdd = () => {
    setSession((prev) => ({
      kind: 'add',
      n: (prev?.n ?? 0) + 1,
      open: true,
      mechanics: pickableMechanics,
    }));
  };

  const openEntryDialog = (kind: 'edit' | 'stop' | 'remove', entry: TicketTimeEntry) => {
    setSession((prev) => ({
      kind,
      n: (prev?.n ?? 0) + 1,
      open: true,
      entry,
    }));
  };

  const closeDialog = () => {
    setSession((prev) => (prev ? { ...prev, open: false } : prev));
  };

  const runCorrection = async (
    call: () => Promise<unknown>,
    successMessage: string,
    fallbackMessage: string,
  ): Promise<string | null> => {
    try {
      await call();
      closeDialog();
      showToast(successMessage, 'success');
      void onReload?.();
      return null;
    } catch (err) {
      const result = classifyTimeError(err, fallbackMessage);
      if (result.action === 'closeAndReload') {
        closeDialog();
        showToast(result.message, 'warning');
        void onReload?.();
        return null;
      }
      return result.message;
    }
  };

  const ticketId = ticket?.id ?? '';

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && session?.open) return;
        onOpenChange(next);
      }}
    >
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader className="border-b border-divider pr-14">
          {pickableMechanics.length > 0 ? (
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <SheetTitle>Time entries</SheetTitle>
                <SheetDescription className="tabular-nums">
                  Logged {formatLogged(timeLog.totals.allSeconds)}
                </SheetDescription>
              </div>
              <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={openAdd}>
                <Plus aria-hidden="true" />
                Add time
              </Button>
            </div>
          ) : (
            <>
              <SheetTitle>Time entries</SheetTitle>
              <SheetDescription className="tabular-nums">
                Logged {formatLogged(timeLog.totals.allSeconds)}
              </SheetDescription>
            </>
          )}
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {groups.length === 0 ? (
            <p className="text-body text-muted-foreground">No time logged yet.</p>
          ) : (
            <div className="flex flex-col gap-5">
              {groups.map((group) => (
                <section key={group.day} aria-label={group.heading} className="flex flex-col gap-1.5">
                  <h3 className="text-label text-muted-foreground">{group.heading}</h3>
                  <ul className="flex flex-col divide-y divide-divider">
                    {group.entries.map((entry) => {
                      const removed = entryRemovedLabel(entry.marks);
                      const marks = entryMarkLabels(entry.marks);
                      const actions = entryActions(entry, { canManage, myMechanicId });
                      return (
                        <li key={entry.id} className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <div
                              className={cn(
                                'flex items-baseline justify-between gap-3 text-body',
                                removed ? 'text-muted-foreground line-through' : 'text-foreground',
                              )}
                            >
                              <span className="min-w-0 font-medium break-words">{entry.mechanicName}</span>
                              <span className="shrink-0 font-semibold tabular-nums">{formatLogged(entryShownSeconds(entry))}</span>
                            </div>
                            <p
                              className={cn(
                                'text-caption tabular-nums',
                                removed ? 'text-muted-foreground line-through' : 'text-muted-strong',
                              )}
                            >
                              {formatEntrySpan(entry)}
                            </p>
                            {marks.length > 0 && (
                              <p className="text-caption break-words text-muted-foreground">{marks.join(', ')}</p>
                            )}
                            {removed && <p className="text-caption break-words text-muted-foreground">{removed}</p>}
                          </div>
                          {actions.length > 0 && (
                            <MoreMenu
                              label={`More actions for ${entry.mechanicName}`}
                              triggerClassName="-my-1 -mr-2 size-11 md:size-8"
                            >
                              <DropdownMenuItem onSelect={() => openEntryDialog('edit', entry)}>
                                <Pencil aria-hidden="true" />
                                Change times
                              </DropdownMenuItem>
                              {actions.includes('stop') && (
                                <DropdownMenuItem onSelect={() => openEntryDialog('stop', entry)}>
                                  <TimerOff aria-hidden="true" />
                                  Stop clock
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem variant="destructive" onSelect={() => openEntryDialog('remove', entry)}>
                                <Trash2 aria-hidden="true" />
                                Remove
                              </DropdownMenuItem>
                            </MoreMenu>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
        {session?.kind === 'add' && (
          <AddTimeEntryDialog
            key={session.n}
            open={session.open}
            onOpenChange={(next) => !next && closeDialog()}
            mechanics={session.mechanics}
            onSave={(payload) =>
              runCorrection(
                () => addTicketTimeEntry(ticketId, payload),
                'Time added.',
                'That didn’t save. Try again.',
              )
            }
          />
        )}
        {session?.kind === 'edit' && (
          <EditTimeEntryDialog
            key={session.n}
            open={session.open}
            onOpenChange={(next) => !next && closeDialog()}
            entry={session.entry}
            onSave={(payload) =>
              runCorrection(
                () => editTicketTimeEntry(ticketId, session.entry.id, payload),
                'Time changed.',
                'That didn’t save. Try again.',
              )
            }
          />
        )}
        {(session?.kind === 'stop' || session?.kind === 'remove') && (
          <TimeEntryReasonDialog
            key={session.n}
            open={session.open}
            onOpenChange={(next) => !next && closeDialog()}
            kind={session.kind}
            entry={session.entry}
            onSave={(reason) =>
              session.kind === 'stop'
                ? runCorrection(
                    () => stopTicketTimeEntry(ticketId, session.entry.id, reason),
                    'Clock stopped.',
                    'That didn’t stop the clock. Try again.',
                  )
                : runCorrection(
                    () => removeTicketTimeEntry(ticketId, session.entry.id, reason),
                    'Entry removed.',
                    'That didn’t remove the entry. Try again.',
                  )
            }
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
