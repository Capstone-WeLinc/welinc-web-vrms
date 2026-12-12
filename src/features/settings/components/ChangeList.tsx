import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { HistoryChange } from '../../../lib/api/settingsApi';
import { formatClockTime, formatDateTime } from '../../../lib/utils/format';
import { actorLabel, changeFields, changeSides, changeWhat, isLongNote } from '../lib/changes';
import { useExpand } from '../hooks/useExpand';
import { ExpandButton } from './SettingsCard';

/** The note keeps its line breaks; a long one starts at two lines with Show more. */
function ChangeNote({ note }: { note: string }) {
  const { open, id, toggle } = useExpand();
  const long = isLongNote(note);
  return (
    <div className="mt-1 flex flex-col items-start gap-1.5">
      <p id={id} className={cn('max-w-prose text-small wrap-anywhere whitespace-pre-line text-muted-foreground', long && !open && 'line-clamp-2')}>
        <span className="sr-only">Note: </span>
        {note}
      </p>
      {long && (
        <ExpandButton open={open} onToggle={toggle} controls={id}>
          {open ? 'Show less' : 'Show more'}
        </ExpandButton>
      )}
    </div>
  );
}

/** A value before and after, with the arrow read as "changed to". */
function Sides({ before, after }: { before: string; after: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground tabular-nums">
      <span className="wrap-anywhere text-muted-foreground">{before}</span>
      <ArrowRight aria-label="changed to" className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="wrap-anywhere">{after}</span>
    </span>
  );
}

/**
 * Change rows: what changed, before and after, the note, then who and when at the side (spec 0012,
 * AC-26). `units` adds each value setting's unit to its numbers. `timeOnly` is for rows already
 * under a day heading.
 */
export function ChangeList({
  changes,
  units = {},
  timeKeys,
  timeOnly = false,
}: {
  changes: HistoryChange[];
  units?: Record<string, string>;
  timeKeys?: ReadonlySet<string>;
  timeOnly?: boolean;
}) {
  return (
    <ul>
      {changes.map((change) => {
        const sides = changeSides(change, units[change.key], timeKeys?.has(change.key) === true);
        const fields = changeFields(change);
        return (
          <li key={change.id} className="flex flex-col gap-x-6 gap-y-1 border-t border-divider px-4 py-3 text-body @lg:flex-row @lg:items-start @lg:justify-between md:px-5">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="min-w-0 font-medium wrap-anywhere text-foreground">{changeWhat(change)}</span>
                {!fields && <Sides before={sides.before} after={sides.after} />}
              </p>
              {fields && (
                <ul className="mt-1 flex flex-col gap-0.5">
                  {fields.map((field) => (
                    <li key={field.label} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-small">
                      <span className="text-muted-foreground">{field.label}:</span>
                      <Sides before={field.before} after={field.after} />
                    </li>
                  ))}
                </ul>
              )}
              {change.note && <ChangeNote note={change.note} />}
            </div>
            <p className="text-small wrap-anywhere text-muted-foreground tabular-nums @lg:max-w-60 @lg:shrink-0 @lg:pt-0.5 @lg:text-right">
              {actorLabel(change.actor)} · <time dateTime={change.createdAt} className="whitespace-nowrap">{timeOnly ? formatClockTime(change.createdAt) : formatDateTime(change.createdAt)}</time>
            </p>
          </li>
        );
      })}
    </ul>
  );
}
