import { useMemo, useState } from 'react';
import { ChevronRight, ListFilter as FilterIcon } from 'lucide-react';
import { useParams, useSearchParams } from 'react-router-dom';
import { BreadcrumbTail } from '@/components/layout/Breadcrumbs';
import { PageHeader } from '@/components/layout/PageHeader';
import { BackLink } from '@/components/shared/BackLink';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Pagination } from '@/components/shared/data-table/Pagination';
import { lastPage } from '@/components/shared/data-table/types';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useAuthStore } from '@/store/authStore';
import type { SummaryTile } from '@/lib/api/reportsApi';
import { ColumnsPopover } from '../components/ColumnsPopover';
import { FilterChips } from '../components/FilterChips';
import { FiltersPanel } from '../components/ReportFilters';
import { DetailsMenu, ReportHeadline } from '../components/ReportHeadline';
import { ReportTable } from '../components/ReportTable';
import { useChoices } from '../hooks/useChoices';
import { useReport } from '../hooks/useReport';
import { useReportInfo } from '../hooks/useReportInfo';
import { useSavedReports } from '../hooks/useSavedReports';
import { readPanelOpen, writePanelOpen } from '../lib/panelState';
import { activeCount, clearFilters, nextSort, PAGE_SIZE, parseQuery, setFilter, toParams, toRequest, withChange, type ListFilter, type ReportQuery } from '../lib/reportQuery';
import { emptyText } from '../lib/reports';

// Spec 0041, UI `/reports/:key` (locked board Reports-R5-B2): a Filters panel and one table card,
// both as tall as the laptop screen leaves, the table scrolling inside its card.
const CARD = 'flex min-h-0 flex-col overflow-hidden rounded-xl bg-card shadow-card';

export function ReportPage() {
  const { key = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const userId = useAuthStore((s) => s.user?.id);
  const { info, loaded, error: catalogError, retry: retryCatalog } = useReportInfo(key);
  const saved = useSavedReports();
  const phone = useMediaQuery('(max-width: 767px)');
  const [panelOpen, setPanelOpen] = useState(() => readPanelOpen(userId));
  const [sheetOpen, setSheetOpen] = useState(false);

  const snapshot = info?.dateBasis === 'none';
  const query = useMemo(() => parseQuery(params), [params]);
  const setQuery = (next: ReportQuery) => setParams(toParams(next, { snapshot }), { replace: true });
  const request = useMemo(() => toRequest(query, { snapshot }), [query, snapshot]);
  const report = useReport(info ? key : '', request);

  const filters = info?.filters ?? [];
  const choices = useChoices({ reportKey: key, filters, snapshot: !!snapshot });
  const count = activeCount(query, { snapshot });
  const shown = report.data ?? report.stale;

  const setPanel = (open: boolean) => {
    setPanelOpen(open);
    writePanelOpen(userId, open);
  };

  if (!loaded && !catalogError) return <Skeleton className="h-96" />;
  if (catalogError) return <ErrorState kind="page" message={catalogError} onRetry={retryCatalog} />;
  if (!info) return <EmptyState title="No such report" description="It may not exist, or you may not have access to it." />;

  const defaultSort = info.defaultSort ?? { key: info.columns?.find((c) => c.sortable)?.id ?? '', dir: 'asc' as const };
  const sort = shown?.sort ?? defaultSort;
  const sortable = new Set(info.columns?.filter((c) => c.sortable).map((c) => c.id));
  const total = shown?.total ?? 0;
  const pages = lastPage(total, PAGE_SIZE);
  const empty = !report.loading && !report.error && report.data?.rows.length === 0;

  const drill = (tile: SummaryTile) => {
    if (!tile.drill) return;
    setQuery(setFilter(query, tile.drill.filter as ListFilter, tile.drill.value.split(',')));
  };

  const filterProps = { filters, query, onChange: setQuery, choices };
  const hiddenNote = shown?.hiddenForRole ? `${shown.hiddenForRole} ${shown.hiddenForRole === 1 ? 'column is' : 'columns are'} hidden for your role` : '';
  const context = [info.description, hiddenNote].filter(Boolean).join(' · ');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <BreadcrumbTail label={info.title} />
      <BackLink to="/reports" label="Reports" />
      <PageHeader title={info.title} context={context} />
      <div className="grid min-h-0 flex-1 gap-4" style={{ gridTemplateColumns: !phone && panelOpen ? '264px minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
        {!phone && panelOpen && (
          <FiltersPanel
            {...filterProps}
            saved={saved.items?.filter((s) => s.reportKey === key) ?? []}
            onHide={() => setPanel(false)}
            onClear={() => setQuery(clearFilters(query))}
            canClear={count > 0}
          />
        )}
        <section aria-label={info.title} className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
            <ReportHeadline reportKey={key} summary={shown?.summary ?? null} onDrill={drill} loading={report.loading} />
            <div className="flex items-center gap-2">
              <DetailsMenu reportKey={key} summary={shown?.summary ?? null} />
              {info.columns && (
                <ColumnsPopover
                  columns={info.columns}
                  shown={shown?.columns.map((c) => c.id) ?? info.columns.filter((c) => c.default).map((c) => c.id)}
                  onChange={(cols) => setQuery(withChange(query, { cols }))}
                />
              )}
            </div>
          </div>
          {(!panelOpen || phone) && (
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
              <Button variant="outline" size="sm" onClick={() => (phone ? setSheetOpen(true) : setPanel(true))} aria-expanded={phone ? sheetOpen : false}>
                <FilterIcon aria-hidden="true" />
                {count > 0 ? `Filters (${count})` : 'Filters'}
                <ChevronRight aria-hidden="true" />
              </Button>
              {!phone && <FilterChips query={query} snapshot={!!snapshot} choices={choices} onChange={setQuery} />}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-auto">
            {report.error ? (
              <ErrorState kind="tile" subject="list" message={report.error} onRetry={report.retry} />
            ) : empty ? (
              <EmptyState
                title={emptyText(key)}
                action={
                  count > 0 && (
                    <Button variant="outline" onClick={() => setQuery(clearFilters(query))}>
                      Clear filters
                    </Button>
                  )
                }
              />
            ) : (
              <ReportTable
                columns={shown?.columns ?? []}
                rows={shown?.rows ?? []}
                totalsRow={shown?.totalsRow}
                sort={sort}
                sortable={sortable}
                onSort={(column) => setQuery(nextSort(query, column, defaultSort))}
                loading={report.loading}
                cards={phone}
              />
            )}
          </div>
          {!report.error && shown && (
            <div className="border-t border-border">
              <p className="px-4 py-3 text-body text-muted-strong">
                <span className="font-semibold text-foreground tabular-nums">{total.toLocaleString('en-US')}</span> {total === 1 ? 'row' : 'rows'}
              </p>
              {pages > 1 && <Pagination page={query.page} pageSize={PAGE_SIZE} total={total} onPageChange={(page) => setQuery(withChange(query, { page }))} />}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
