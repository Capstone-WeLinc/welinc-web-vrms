import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Plus, SearchX, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { PageHeader } from '../../../components/layout/PageHeader';
import { lastPage } from '../../../components/shared/data-table/types';
import { EmptyState } from '../../../components/shared/EmptyState';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useCan } from '../../../lib/permissions/usePermissions';
import { EntryResults, EntryResultsSkeleton } from '../components/EntryResults';
import { LibraryToolbar } from '../components/LibraryToolbar';
import { SuggestDialog } from '../components/SuggestDialog';
import { SystemRail } from '../components/SystemRail';
import { useCategories, useEntryList, useEntrySearch } from '../hooks/useKnowledgeData';
import { useLibraryFilters } from '../hooks/useLibraryFilters';
import { LIBRARY_PAGE_SIZE, libraryParams, searchParams } from '../lib/libraryFilters';

// The old page kept made up SOPs in the browser; nothing reads them any more (AC-11).
const OLD_ARTICLES_KEY = 'welinc_kb_articles';

const PANEL = 'rounded-xl border border-transparent bg-card shadow-card';

/** The guides library (spec 0044, AC-5 to AC-9): one laptop screen, the list scrolls inside it. */
export function KnowledgeLibraryPage() {
  const isEditor = useCan('knowledge.edit');
  // Editors write entries themselves; a reader with knowledge.suggest sends a suggestion
  const canManage = useCan('lookups.manage');
  const suggests = useCan('knowledge.suggest') && !isEditor;
  const location = useLocation();
  const { filters, page, searchText, setSearchText, clearSearch, setFilters, setPage, clearFilters } = useLibraryFilters(isEditor);
  // The list call (never with q) feeds the rail's counts and the model list; while a search is
  // typed, the rows come from the search call instead (AC-13).
  const base = useEntryList(libraryParams(filters, page));
  const found = useEntrySearch(searchParams(filters, page));
  const searching = filters.q !== '';
  const list = searching
    ? { ...found, data: found.data && base.data ? { ...base.data, data: found.data.data, total: found.data.total } : undefined }
    : base;
  const categories = useCategories();
  const [suggesting, setSuggesting] = useState(false);
  const [filtering, setFiltering] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem(OLD_ARTICLES_KEY);
    } catch {
      // Storage can be blocked; there is nothing to clean up then.
    }
  }, []);

  // A page past the last one (entries deactivated since the link was made) moves to the last page.
  const total = list.data?.total ?? 0;
  const last = lastPage(total, LIBRARY_PAGE_SIZE);
  const pastEnd = list.state === 'ready' && total > 0 && page > last;
  useEffect(() => {
    if (pastEnd) setPage(last);
  }, [pastEnd, last, setPage]);

  const newEntry = isEditor ? (
    <Button asChild>
      <Link to="/knowledge-base/new">
        <Plus aria-hidden="true" />
        New guide
      </Link>
    </Button>
  ) : undefined;

  let body;
  if (list.state === 'error') {
    body = (
      <ErrorState kind="page" title="Couldn’t load the knowledge base." message={list.errorMessage ?? 'Check your connection, then try again.'} onRetry={list.retry} retryText="Retry" />
    );
  } else if (list.state === 'loading' || pastEnd || !list.data) {
    body = <EntryResultsSkeleton />;
  } else if (base.data?.libraryTotal === 0) {
    body = (
      <div className="flex flex-1 items-center justify-center p-6">
        {isEditor ? (
          <EmptyState
            icon={BookOpen}
            title="No guides yet."
            description="Start from Suggestions, or add one."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button asChild variant="outline">
                  <Link to="/knowledge-base/suggestions">Open suggestions</Link>
                </Button>
                {newEntry}
              </div>
            }
          />
        ) : (
          <EmptyState icon={BookOpen} title="No guides yet." description="Guides your team adds show up here." />
        )}
      </div>
    );
  } else if (list.data.data.length === 0) {
    body = (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState
          icon={SearchX}
          title={filters.q ? `No guide matches “${filters.q}”.` : 'No guides here.'}
          description="Not the one? Try other words, or pick another system."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={clearFilters}>
                Clear all
              </Button>
              {suggests && <Button onClick={() => setSuggesting(true)}>Suggest a guide</Button>}
            </div>
          }
        />
      </div>
    );
  } else {
    body = (
      <EntryResults
        entries={list.data.data}
        total={list.data.total}
        page={page}
        isEditor={isEditor}
        from={location.pathname + location.search}
        onPageChange={setPage}
      />
    );
  }

  const filterCount = (filters.system !== 'all' ? 1 : 0) + (filters.view !== 'active' ? 1 : 0) + (filters.model !== 'all' ? 1 : 0);
  const rail = (onChange: typeof setFilters) => (
    <SystemRail
      value={filters}
      systems={categories.data ?? []}
      counts={base.data?.categoryCounts ?? null}
      canManage={canManage}
      onChange={onChange}
    />
  );

  return (
    <div className="flex flex-col lg:h-below-topbar">
      <PageHeader title="Knowledge base" action={newEntry} />
      {/* From md the sidebar holds Suggestions; a phone with the tab bar needs this way in. */}
      {isEditor && (
        <Link to="/knowledge-base/suggestions" className="-mt-3 mb-3 inline-flex min-h-11 items-center text-body font-medium text-primary md:hidden">
          Suggestions
        </Link>
      )}
      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-4 xl:grid-cols-5">
        <aside className={`${PANEL} hidden min-h-0 overflow-y-auto p-2 lg:block`}>{rail(setFilters)}</aside>
        <section className={`${PANEL} flex min-h-0 flex-col overflow-hidden lg:col-span-3 xl:col-span-4`}>
          <div className="flex flex-col gap-2 border-b border-divider p-3 sm:flex-row sm:items-center">
            <LibraryToolbar
              searchText={searchText}
              sort={filters.sort}
              q={filters.q}
              model={filters.model}
              models={base.data?.truckModels ?? []}
              onModelChange={(model) => setFilters({ model })}
              view={filters.view}
              viewCounts={
                base.data?.viewCounts
                  ? {
                      active: Math.max(0, base.data.libraryTotal - base.data.viewCounts.drafts - base.data.viewCounts.inactive),
                      drafts: base.data.viewCounts.drafts,
                      inactive: base.data.viewCounts.inactive,
                    }
                  : undefined
              }
              onViewChange={(view) => setFilters({ view })}
              isEditor={isEditor}
              onSearchTextChange={setSearchText}
              onClearSearch={clearSearch}
              onSortChange={(sort) => setFilters({ sort })}
            />
            <Button type="button" variant="outline" size="touch" className="lg:hidden" onClick={() => setFiltering(true)}>
              <SlidersHorizontal aria-hidden="true" />
              Filters
              {filterCount > 0 && <span className="tabular-nums text-caption">{filterCount}</span>}
            </Button>
          </div>
          {body}
        </section>
      </div>
      <Sheet open={filtering} onOpenChange={setFiltering}>
        <SheetContent side="bottom" aria-describedby={undefined}>
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="max-h-96 overflow-y-auto px-2 pb-4">
            {rail((patch) => {
              setFilters(patch);
              setFiltering(false);
            })}
          </div>
        </SheetContent>
      </Sheet>
      {suggests && (
        <SuggestDialog open={suggesting} onOpenChange={setSuggesting} kind="NEW_ENTRY" initialBody={filters.q} />
      )}
    </div>
  );
}
