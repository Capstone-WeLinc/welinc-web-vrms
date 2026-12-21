import { useState } from 'react';
import { Inbox } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { EmptyState } from '../../../components/shared/EmptyState';
import { ErrorState } from '../../../components/shared/ErrorState';
import { Pagination } from '../../../components/shared/data-table/Pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '../../../hooks/useMediaQuery';
import { getReview, type ReviewRow, type ReviewType } from '../../../lib/api/knowledgeApi';
import { refreshNavCounts } from '../../../lib/navCounts';
import { KnowledgeHeader } from '../components/KnowledgeHeader';
import { ReviewPanel } from '../components/ReviewPanel';
import { useLoad } from '../hooks/useLoad';

const PAGE_SIZE = 20;
const TYPE_LABEL: Record<string, string> = {
  NEEDS_REVIEW: 'Needs review',
  FROM_MECHANICS: 'From mechanics',
  TICKET_CHANGES: 'Ticket changes',
  RECURRING: 'Recurring problem',
  AI_FLAGS: 'AI flag',
  AI_DRAFTS: 'AI draft',
};

const fetchReview = (key: string) => {
  const [type, page] = key.split('|');
  return getReview(type ? (type as ReviewType) : undefined, Number(page));
};

const age = (since: string) => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(since).getTime()) / 86_400_000));
  return `${days} d`;
};

/** To review (spec 0044, AC-28): one list of everything an editor should look at, with a side panel. */
export function KnowledgeSuggestionsPage() {
  const wide = useMediaQuery('(min-width: 1024px)');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const list = useLoad(`${type}|${page}`, fetchReview, 'The review list didn’t load.');
  const rows = list.data?.rows ?? [];
  // The list shrank under the page (the last item on it was cleared): go to the last page that has items
  const last = Math.max(1, Math.ceil((list.data?.total ?? 0) / PAGE_SIZE));
  if (list.data && page > last) setPage(last);
  const current = rows.find((r) => `${r.type}|${r.key}` === selected) ?? null;

  const changed = () => {
    setSelected(null);
    refreshNavCounts();
    void list.refresh();
  };
  const pick = (row: ReviewRow) => setSelected(`${row.type}|${row.key}`);

  let body;
  if (list.state === 'error') {
    body = <ErrorState kind="page" title="Couldn’t load the review list." message={list.errorMessage ?? ''} onRetry={list.retry} retryText="Retry" />;
  } else if (!list.data) {
    body = (
      <ul aria-hidden="true" className="flex flex-col">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="flex flex-col gap-2 border-b border-divider p-4">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </li>
        ))}
      </ul>
    );
  } else if (rows.length === 0) {
    body = (
      <div className="flex flex-1 items-center justify-center p-6">
        <EmptyState icon={Inbox} title="Nothing needs review." description="The library is up to date." />
      </div>
    );
  } else {
    body = (
      <ul aria-label="To review" className="min-h-0 flex-1 overflow-y-auto">
        {rows.map((row) => {
          const active = selected === `${row.type}|${row.key}`;
          return (
            <li key={`${row.type}|${row.key}`} className="border-b border-divider">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => pick(row)}
                className={cn('flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset', active && 'bg-info-bg')}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-muted px-2 py-0.5 text-caption font-semibold text-muted-strong">{TYPE_LABEL[row.type] ?? row.type}</span>
                    {row.unsafe && <span className="rounded-md bg-error-bg px-2 py-0.5 text-caption font-semibold text-error">Unsafe</span>}
                    <span className="min-w-0 text-body font-semibold break-words text-foreground">{row.title}</span>
                  </span>
                  <span className="text-caption text-muted-foreground">{row.reason}</span>
                </span>
                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                  {row.count > 1 && <span className="mr-2">{row.count}</span>}
                  {age(row.since)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex flex-col">
      <KnowledgeHeader isEditor />
      <div className="grid gap-4 lg:grid-cols-5 lg:items-start">
        <Card className="min-w-0 gap-0 overflow-hidden p-0 lg:col-span-3">
          <div className="flex items-center justify-between gap-3 border-b border-divider p-3">
            <h2 className="text-group font-semibold text-foreground">To review</h2>
            <Select
              value={type || 'ALL'}
              onValueChange={(v) => {
                setType(v === 'ALL' ? '' : v);
                setPage(1);
                setSelected(null);
              }}
            >
              <SelectTrigger aria-label="Type" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All</SelectItem>
                  {(list.data?.types ?? []).map((t) => (
                    <SelectItem key={t.type} value={t.type}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
          {body}
          {list.data && list.data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.total} onPageChange={setPage} />}
        </Card>
        {wide ? (
          <Card className="gap-4 p-5 lg:col-span-2 lg:sticky lg:top-20">
            {current ? <ReviewPanel key={selected} row={current} onChanged={changed} /> : <p className="text-body text-muted-foreground">Pick a row to see its details.</p>}
          </Card>
        ) : (
          <Sheet open={current !== null} onOpenChange={(open) => !open && setSelected(null)}>
            <SheetContent side="bottom" aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle>Details</SheetTitle>
              </SheetHeader>
              <div className="max-h-96 overflow-y-auto px-4 pb-6">{current && <ReviewPanel key={selected} row={current} onChanged={changed} />}</div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </div>
  );
}
