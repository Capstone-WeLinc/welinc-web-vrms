import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DataTableProps } from '../../../components/shared/data-table/types';
import { foldRows } from '../lib/lookupRows';
import { ExpandButton, SettingsCard } from './SettingsCard';
import { SettingsTable } from './SettingsTable';

/** A lookup list's rows from useLoad. The Lookup lists page owns it, so one search covers every list. */
export interface LookupLoad<T> {
  state: 'loading' | 'error' | 'ready';
  data: T[] | null;
  errorMessage?: string;
  retry: () => void;
  refresh: () => Promise<void>;
}

/** What the page hands each list. */
export interface LookupPanelProps<T> {
  load: LookupLoad<T>;
  /** The rows that match the search: all of them without one. */
  rows: T[];
  searching: boolean;
  expanded: boolean;
  onExpanded: (expanded: boolean) => void;
}

/** A row's name, with its quiet second line on phones. */
export function LookupName({ name, detail }: { name: string; detail?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-col justify-center max-md:min-h-11">
      <span className="font-medium wrap-anywhere">{name}</span>
      {detail && <span className="text-small font-normal text-muted-foreground md:hidden">{detail}</span>}
    </span>
  );
}

type TableProps<T> = Pick<DataTableProps<T>, 'columns' | 'getRowId' | 'rowActions' | 'rowActionsLabel' | 'empty'>;

/** One lookup list: its card with the New button beside the title, and its rows, folded when there are many. */
export function LookupCard<T>({
  id,
  title,
  help,
  noun,
  onNew,
  load,
  rows,
  searching,
  expanded,
  onExpanded,
  children,
  ...table
}: LookupPanelProps<T> &
  TableProps<T> & {
    id: string;
    title: string;
    help: string;
    /** What one row is called, for the New button: "vehicle type". */
    noun: string;
    /** Left out on a list nobody edits here: no New button. */
    onNew?: () => void;
    /** The list's dialog. */
    children?: ReactNode;
  }) {
  const { shown, folds } = foldRows(rows, expanded, searching);
  // A search hides a list with no match, but a list that failed to load still says so
  const hidden = searching && load.state === 'ready' && rows.length === 0;
  return (
    <>
      {!hidden && (
        <SettingsCard
          id={id}
          title={title}
          help={help}
          action={
            onNew && (
              <Button size="sm" className="h-11 md:h-9" onClick={onNew}>
                <Plus aria-hidden="true" />
                <span>
                  New <span className="max-sm:sr-only">{noun}</span>
                </span>
              </Button>
            )
          }
        >
          <SettingsTable flush label={title} rows={shown} state={load.state} errorMessage={load.errorMessage} onRetry={load.retry} {...table} />
          {folds && (
            <div className="border-t border-divider px-4 py-2.5 md:px-5">
              <ExpandButton open={expanded} onToggle={() => onExpanded(!expanded)}>
                {expanded ? 'Show fewer' : `Show all ${rows.length}`}
                <span className="sr-only">{` ${title.toLowerCase()}`}</span>
              </ExpandButton>
            </div>
          )}
        </SettingsCard>
      )}
      {children}
    </>
  );
}
