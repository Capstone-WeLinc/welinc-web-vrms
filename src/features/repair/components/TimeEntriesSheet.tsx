import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import type { TicketTimeLog } from '../../../types';
import {
  entryMarkLabels,
  entryRemovedLabel,
  formatEntrySpan,
  formatLogged,
  groupEntriesByDay,
} from '../lib/timeLog';

interface TimeEntriesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timeLog: TicketTimeLog;
}

/**
 * Spec 0039, AC-31: read-only sheet listing every time log entry on the ticket, newest first,
 * grouped by Manila calendar day with plain words for marks and struck-through removed rows.
 */
export function TimeEntriesSheet({ open, onOpenChange, timeLog }: TimeEntriesSheetProps) {
  const groups = groupEntriesByDay(timeLog.entries);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader className="border-b border-divider pr-14">
          <SheetTitle>Time entries</SheetTitle>
          <SheetDescription className="tabular-nums">
            Logged {formatLogged(timeLog.totals.allSeconds)}
          </SheetDescription>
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
                      return (
                        <li key={entry.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
                          <div
                            className={cn(
                              'flex items-baseline justify-between gap-3 text-body',
                              removed ? 'text-muted-foreground line-through' : 'text-foreground',
                            )}
                          >
                            <span className="min-w-0 font-medium break-words">{entry.mechanicName}</span>
                            <span className="shrink-0 font-semibold tabular-nums">{formatLogged(entry.seconds)}</span>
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
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
