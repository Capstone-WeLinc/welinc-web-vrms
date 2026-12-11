import { useEffect, useId, useRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { InitialsTile } from '@/components/ui/initials-tile';
import { BadgePill } from '../../../../components/shared/BadgePill';
import type { Crew } from '../../lib/crew';
import { openCountText } from '../../lib/workCopy';
import { WORK_LABELS, WORK_STATE_CLASSES } from '../../lib/workload';

interface CrewSectionProps {
  crew: Crew;
  /** Opens that mechanic's view inside the dialog (AC-21). */
  onOpen: (userId: string) => void;
  /** The crew row to focus on mount: the one Back returned from. */
  focusId?: string | null;
}

/**
 * Spec 0050, AC-20 and AC-21: a lead's crew, busiest first, every row shown (the dialog scrolls).
 * A row opens that mechanic inside the same dialog.
 */
export function CrewSection({ crew, onOpen, focusId }: CrewSectionProps) {
  const headingId = useId();
  const rows = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    if (focusId) rows.current.get(focusId)?.focus();
  }, [focusId]);

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h3 id={headingId} className="text-body font-semibold text-foreground">
          Crew
          <span className="ml-2 font-medium text-muted-foreground tabular-nums">{crew.members.length}</span>
        </h3>
        {crew.members.length > 0 && (
          <span className="text-small text-muted-foreground tabular-nums">
            {crew.free} free · {crew.occupied} occupied
          </span>
        )}
      </div>

      {crew.members.length === 0 ? (
        <p className="text-body text-muted-foreground">{crew.emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-divider rounded-xl border">
          {crew.members.map(({ user, row }) => {
            const state = row.occupied ? 'occupied' : 'free';
            return (
              <li key={user.id}>
                <button
                  type="button"
                  ref={(el) => {
                    if (el) rows.current.set(user.id, el);
                    else rows.current.delete(user.id);
                  }}
                  onClick={() => onOpen(user.id)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset max-md:min-h-13"
                >
                  <InitialsTile name={user.name} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-body font-semibold text-foreground" title={user.name}>
                      {user.name}
                    </span>
                    <span className="truncate text-small text-muted-foreground sm:hidden">{row.garage?.name}</span>
                  </span>
                  <span className="w-28 shrink-0 truncate text-small text-muted-foreground max-sm:hidden">{row.garage?.name}</span>
                  <span className="w-24 shrink-0">
                    <BadgePill className={WORK_STATE_CLASSES[state]}>{WORK_LABELS[state]}</BadgePill>
                  </span>
                  <span className="w-32 shrink-0 text-right text-small text-muted-foreground tabular-nums max-sm:w-auto">
                    {openCountText(row.total)}
                    {(row.overdue ?? 0) > 0 && <span className="font-semibold text-destructive"> · {row.overdue} overdue</span>}
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
