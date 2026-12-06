import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { ROW_GRID } from '../lib/rowLayout';
import { didntComeBackHelp } from '../lib/guideHeadline';
import { EntryRow } from './EntryRow';

interface EntryResultsProps {
  entries: KnowledgeEntrySummary[];
  total: number;
  /** More guides loading, or the reason they didn't. */
  loadingMore: boolean;
  moreError: string | null;
  isEditor: boolean;
  /** Where the guide's back link returns: this library view. */
  from: string;
  onLoadMore: () => void;
}

/** Divider rows that scroll inside their panel, so the page itself never does (spec 0044). */
export function EntryResults({ entries, total, loadingMore, moreError, isEditor, from, onLoadMore }: EntryResultsProps) {
  const sentinel = useRef<HTMLLIElement>(null);
  const loadMore = useRef(onLoadMore);
  useEffect(() => {
    loadMore.current = onLoadMore;
  });
  const hasMore = entries.length < total;
  const idle = hasMore && !loadingMore && !moreError;
  // Watching again after every batch fires at once when the end is still in view.
  useEffect(() => {
    const el = sentinel.current;
    if (!idle || !el) return;
    const observer = new IntersectionObserver((hits) => {
      if (hits.some((h) => h.isIntersecting)) loadMore.current();
    }, { rootMargin: '200px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [idle, entries.length]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="sr-only" aria-live="polite">
        {total === 1 ? '1 guide found' : `${total} guides found`}
      </p>
      <div aria-hidden="true" className="hidden border-b border-divider px-4 py-2 text-caption text-muted-foreground lg:block">
        <div className={ROW_GRID}>
          <span className="lg:col-span-5">Fix</span>
          <span className="lg:col-span-3">Applies to</span>
          <span className="lg:col-span-2" title={didntComeBackHelp()}>Didn’t come back</span>
        </div>
      </div>
      <ul aria-label="Guides" className="min-h-0 flex-1 lg:overflow-y-auto">
        {entries.map((entry) => (
          <EntryRow key={entry.id} entry={entry} isEditor={isEditor} from={from} />
        ))}
        <li ref={sentinel} className="flex min-h-12 items-center justify-center gap-3 px-4 py-3 text-caption text-muted-foreground">
          {moreError ? (
            <>
              <span>{moreError}</span>
              <Button type="button" variant="outline" size="sm" onClick={onLoadMore}>
                Try again
              </Button>
            </>
          ) : (
            <span aria-live="polite">{loadingMore ? 'Loading more…' : `Showing ${entries.length} of ${total}`}</span>
          )}
        </li>
      </ul>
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
