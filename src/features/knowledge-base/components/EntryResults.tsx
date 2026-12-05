import { Skeleton } from '@/components/ui/skeleton';
import { Pagination } from '../../../components/shared/data-table/Pagination';
import type { KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { LIBRARY_PAGE_SIZE } from '../lib/libraryFilters';
import { ROW_GRID } from '../lib/rowLayout';
import { EntryRow } from './EntryRow';

interface EntryResultsProps {
  entries: KnowledgeEntrySummary[];
  total: number;
  page: number;
  isEditor: boolean;
  /** Where the guide's back link returns: this library view. */
  from: string;
  onPageChange: (page: number) => void;
}

/** Divider rows that scroll inside their panel, so the page itself never does (spec 0044). */
export function EntryResults({ entries, total, page, isEditor, from, onPageChange }: EntryResultsProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only" aria-live="polite">
        {total === 1 ? '1 guide found' : `${total} guides found`}
      </p>
      <div aria-hidden="true" className="hidden border-b border-divider px-4 py-2 text-caption text-muted-foreground lg:block">
        <div className={ROW_GRID}>
          <span className="lg:col-span-5">Fix</span>
          <span className="lg:col-span-3">Applies to</span>
          <span className="lg:col-span-2">Fixed first time</span>
        </div>
      </div>
      <ul aria-label="Guides" className="min-h-0 flex-1 lg:overflow-y-auto">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} isEditor={isEditor} from={from} />
        ))}
      </ul>
      {total > LIBRARY_PAGE_SIZE && <Pagination page={page} pageSize={LIBRARY_PAGE_SIZE} total={total} onPageChange={onPageChange} />}
    </div>
  );
}

/** Rows shaped like results (AC-9). */
export function EntryResultsSkeleton() {
  return (
    <ul aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <li key={index} className="flex min-h-14 flex-col justify-center gap-2 border-b border-divider px-4 py-2.5">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-24" />
        </li>
      ))}
    </ul>
  );
}
