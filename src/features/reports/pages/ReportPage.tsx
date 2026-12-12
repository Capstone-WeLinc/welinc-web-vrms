import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ChevronRight, ListFilter as FilterIcon } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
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
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { ReportBreakdown } from '../components/ReportBreakdown';
import { getSavedReport, updateSavedReport, type SavedReportView, type Frequency, type ReportInfo, type SummaryTile } from '@/lib/api/reportsApi';
import { usePermissions, useCan } from '@/lib/permissions/usePermissions';
import { foreignGarageIds, foreignReportMessage } from '../../garages/pickerLogic';
import { FilterSheet } from '../components/FilterSheet';
import { ScheduleDialog } from '../components/ScheduleDialog';
import { ExportMenu } from '../components/ExportMenu';
import { SaveDialog } from '../components/SaveDialog';
import { SaveMenu } from '../components/SaveMenu';
import { ColumnsPopover } from '../components/ColumnsPopover';
import { FilterChips } from '../components/FilterChips';
import { FiltersPanel } from '../components/ReportFilters';
import { DetailsMenu, DrilledHeadline, ReportHeadline } from '../components/ReportHeadline';
import { ReportTable } from '../components/ReportTable';
import { useChoices } from '../hooks/useChoices';
import { useReport } from '../hooks/useReport';
import { useReportInfo } from '../hooks/useReportInfo';
import { useReportExport } from '../hooks/useReportExport';
import { useSavedReports } from '../hooks/useSavedReports';
import { useSubscriptions } from '../hooks/useSubscriptions';
import { readPanelOpen, writePanelOpen } from '../lib/panelState';
import { activeCount, addressFromSaved, chooseColumns, clearFilters, nextSort, PAGE_SIZE, parseQuery, sameQuery, savedBody, scheduleFilters, setFilter, toExportQuery, toParams, toRequest, withChange, type ReportQuery } from '../lib/reportQuery';
import { emptyText, FREQUENCY_LABELS } from '../lib/reports';
import { monthText } from '../lib/period';
import { drilledHeadline, drilledTotal, drillOf, rowNoun } from '../lib/reportView';
import { MoreMenu } from '@/components/shared/MoreMenu';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { exportBlocked } from '../lib/reports';
import { FORMAT_LABELS } from '../hooks/useReportExport';

// Spec 0041, UI `/reports/:key` (locked board Reports-R5-B2): a Filters panel and one table card,
// both as tall as the laptop screen leaves, the table scrolling inside its card.
const CARD = 'flex min-h-0 flex-col overflow-hidden rounded-xl bg-card shadow-card';

export function ReportPage() {
  const { key = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const userId = useAuthStore((s) => s.user?.id);
  const { garages } = usePermissions();
  const { info, loaded, error: catalogError, retry: retryCatalog } = useReportInfo(key);
  const saved = useSavedReports();
  const phone = useMediaQuery('(max-width: 767px)');
  const [panelOpen, setPanelOpen] = useState(() => readPanelOpen(userId));
  const [sheetOpen, setSheetOpen] = useState(false);

  const canExport = useCan('reports.export');
  const [loadedView, setSavedView] = useState<SavedReportView | null>(null);
  const [saveDialog, setSaveDialog] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const subscriptions = useSubscriptions();
  const [savingChanges, setSavingChanges] = useState(false);
  const savedId = params.get('saved');
  const savedView = savedId && loadedView?.id === savedId ? loadedView : null;
  const { busy: exportBusy, run: runExport } = useReportExport(() => undefined);

  const snapshot = info?.dateBasis === 'none';
  const query = useMemo(() => parseQuery(params), [params]);
  const withSaved = (next: URLSearchParams) => {
    if (savedId) next.set('saved', savedId);
    return next;
  };
  const setQuery = (next: ReportQuery) => setParams(withSaved(toParams(next, { snapshot })), { replace: true });

  // Opening a saved report: its query goes into the address once, then the address is the truth
  useEffect(() => {
    if (!savedId) return;
    let current = true;
    getSavedReport(savedId)
      .then((view) => {
        if (!current) return;
        setSavedView(view);
        if ([...new URLSearchParams(window.location.search).keys()].every((k) => k === 'saved')) setParams(addressFromSaved(view), { replace: true });
      })
      .catch((err) => current && showToast(getApiErrorMessage(err, 'The saved report could not be opened.'), 'error'));
    return () => {
      current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedId]);
  const request = useMemo(() => toRequest(query, { snapshot }), [query, snapshot]);
  const report = useReport(info ? key : '', request);

  const filters = info?.filters ?? [];
  const choices = useChoices({ reportKey: key, filters, snapshot: !!snapshot });
  const count = activeCount(query, { snapshot });
  const shown = report.data ?? report.stale;
  // A caption link's filter is on: the same report without it gives the "of 27" and "Show all 27"
  const drilled = drilledHeadline(key, shown?.summary ?? [], query.filters);
  const whole = drilled ? setFilter(query, drilled.filter, []) : query;
  const wholeReport = useReport(drilled ? key : '', toRequest(whole, { snapshot }));

  const setPanel = (open: boolean) => {
    setPanelOpen(open);
    writePanelOpen(userId, open);
  };

  if (!loaded && !catalogError) return <Skeleton className="h-96" />;
  if (catalogError) return <ErrorState kind="page" message={catalogError} onRetry={retryCatalog} />;
  if (!info) return <EmptyState title="No such report" description="It may not exist, or you may not have access to it." />;

  // Spec 0046, AC-22: a saved report filtered to a garage this person doesn't have says so
  const foreign = savedView ? foreignGarageIds(savedView.filters?.garageId, garages) : [];
  const foreignNames = foreign.map((id) => choices('garageId').find((option) => option.value === id)?.label ?? 'another garage');

  const defaultSort = defaultSortOf(info);
  // The saved query as the address would hold it: default columns and sort are left out there
  const savedQuery = savedView ? normalized(parseQuery(addressFromSaved(savedView)), info, defaultSortOf(info)) : null;
  const dirty = !!savedQuery && !sameQuery(query, savedQuery);

  const sort = shown?.sort ?? defaultSort;
  const sortable = new Set(info.columns?.filter((c) => c.sortable).map((c) => c.id));
  const total = shown?.total ?? 0;
  const pages = lastPage(total, PAGE_SIZE);
  const empty = !report.loading && !report.error && report.data?.rows.length === 0;

  const drill = (tile: SummaryTile) => {
    const target = drillOf(tile);
    if (target) setQuery(setFilter(query, target.filter, target.values));
  };

  const filterProps = { filters, query, onChange: setQuery, choices };
  const shownIds = shown?.columns.map((c) => c.id) ?? [];
  const body = savedBody(query, shownIds, sort, { snapshot: !!snapshot });
  const saveChanges = async () => {
    if (!savedView) return;
    setSavingChanges(true);
    try {
      const updated = await updateSavedReport(savedView.id, { lastUpdatedAt: savedView.updatedAt, ...body });
      setSavedView({ ...savedView, ...updated, ...body });
      saved.reload();
      showToast('Changes saved.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'The changes were not saved.'), 'error');
    } finally {
      setSavingChanges(false);
    }
  };
  const notes = [
    shown?.hiddenForRole ? `${shown.hiddenForRole} ${shown.hiddenForRole === 1 ? 'column is' : 'columns are'} hidden for your role` : '',
    savedView?.ignored?.filters.length ? `${savedView.ignored.filters.length} ${savedView.ignored.filters.length === 1 ? 'filter' : 'filters'} in this saved report no longer applies` : '',
    dirty ? 'Unsaved changes' : '',
  ].filter(Boolean);
  const context = [savedView ? `Based on ${info.title}${savedView.mine ? '' : ` · Shared by ${savedView.ownerName}`}` : info.description, ...notes].join(' · ');

  return (
    <div className="flex flex-col md:h-below-topbar">
      <BreadcrumbTail label={info.title} />
      <BackLink to="/reports" label="Reports" />
      <PageHeader
        title={savedView?.name ?? info.title}
        context={context}
        action={
          phone ? (
            <MoreMenu label="Report actions" triggerClassName="self-end">
              <DropdownMenuItem onSelect={() => (savedView && dirty && savedView.canEdit ? void saveChanges() : setSaveDialog(true))}>
                {savedView ? (dirty && savedView.canEdit ? 'Save changes' : 'Save as new') : 'Save'}
              </DropdownMenuItem>
              {savedView && dirty && (
                <DropdownMenuItem onSelect={() => setParams(addressFromSaved(savedView), { replace: true })}>Discard changes</DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => setScheduling(true)}>Schedule</DropdownMenuItem>
              {canExport &&
                (['csv', 'xlsx', 'pdf'] as const).map((format) => {
                  const reason = shown ? exportBlocked(format, total) : null;
                  return (
                    <DropdownMenuItem
                      key={format}
                      disabled={!shown || !!reason || !!exportBusy || !!report.error || empty}
                      onSelect={() => void runExport(`${key}:${format}`, key, format, toExportQuery(query, { snapshot: !!snapshot }) + (savedId ? `&savedId=${savedId}` : ''))}
                      className="flex-col items-start gap-0.5"
                    >
                      <span>{exportBusy === `${key}:${format}` ? `Preparing ${FORMAT_LABELS[format]}…` : `Export ${FORMAT_LABELS[format]}`}</span>
                      {/* As on the desktop Export menu: a disabled format says why */}
                      {reason && <span className="text-small whitespace-normal text-muted-strong">{reason}</span>}
                    </DropdownMenuItem>
                  );
                })}
            </MoreMenu>
          ) : (
          <div className="flex gap-2 *:w-auto">
            <SaveMenu saved={!!savedView} canEdit={!!savedView?.canEdit} dirty={dirty} saving={savingChanges} onSave={() => setSaveDialog(true)} onSaveChanges={() => void saveChanges()} onDiscard={() => savedView && setParams(addressFromSaved(savedView), { replace: true })} />
            <ScheduleButton
              onClick={() => setScheduling(true)}
              current={subscriptions.items?.find((s) => (savedView ? s.savedReportId === savedView.id : !s.savedReportId && s.reportKey === key))?.frequency}
            />
            {canExport && (
              <ExportMenu
                total={report.error ? null : shown ? total : null}
                disabled={!!report.error || empty}
                busy={exportBusy ? (exportBusy.split(':')[1] as 'csv' | 'xlsx' | 'pdf') : null}
                onExport={(format) => void runExport(`${key}:${format}`, key, format, toExportQuery(query, { snapshot: !!snapshot }) + (savedId ? `&savedId=${savedId}` : ''))}
              />
            )}
          </div>
          )
        }
      />
      {foreign.length > 0 && (
        <p role="status" className="mb-4 rounded-lg border border-border bg-card px-4 py-3 text-body text-muted-strong">
          {foreignReportMessage(foreignNames)}
        </p>
      )}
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
            {drilled ? (
              <DrilledHeadline
                drilled={drilled}
                total={drilledTotal(key, wholeReport.data?.summary ?? [], snapshot ? '' : monthText(query.period, new Date()))}
                onShowAll={() => setQuery(whole)}
              />
            ) : (
              <ReportHeadline reportKey={key} summary={shown?.summary ?? null} onDrill={drill} loading={report.loading} />
            )}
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
          {/* Spec 0049, AC-24: the breakdown under the summary strip, under the same filters */}
          {!report.error && shown?.breakdown && <ReportBreakdown breakdown={shown.breakdown} />}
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
      {phone && (
        <FilterSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          filters={filters}
          query={query}
          onChange={setQuery}
          choices={choices}
          onClear={() => setQuery(clearFilters(query))}
          canClear={count > 0}
          total={report.error ? null : shown ? total : null}
          noun={rowNoun(key)}
        />
      )}
      {scheduling && (
        <ScheduleDialog
          report={info}
          savedId={savedView?.id}
          filters={scheduleFilters(body.filters)}
          name={savedView?.name}
          onClose={() => setScheduling(false)}
          onScheduled={subscriptions.reload}
        />
      )}
      {saveDialog && (
        <SaveDialog
          reportKey={key}
          query={body}
          initialName={savedView ? `${savedView.name} copy` : ''}
          onClose={() => setSaveDialog(false)}
          onSaved={(made) => {
            setSaveDialog(false);
            saved.reload();
            showToast(`Saved as ${made.name}.`, 'success');
            const next = toParams(query, { snapshot });
            next.set('saved', made.id);
            setParams(next, { replace: true });
          }}
        />
      )}
    </div>
  );
}

const defaultSortOf = (info: ReportInfo) => info.defaultSort ?? { key: info.columns?.find((c) => c.sortable)?.id ?? '', dir: 'asc' as const };

function normalized(query: ReportQuery, info: ReportInfo, defaultSort: { key: string; dir: 'asc' | 'desc' }): ReportQuery {
  const defaults = info.columns?.filter((c) => c.default).map((c) => c.id) ?? [];
  const cols = query.cols ? chooseColumns(query.cols, defaults) : null;
  const isDefaultSort = query.sort === defaultSort.key && query.dir === defaultSort.dir;
  return { ...query, cols, sort: isDefaultSort ? null : query.sort, dir: isDefaultSort ? null : query.dir };
}

function ScheduleButton({ onClick, current }: { onClick: () => void; current?: Frequency }) {
  // Scheduled: the label says how often, and the button leads to the list that changes or stops it
  if (current) {
    return (
      <Button variant="outline" asChild>
        <Link to="/reports#scheduled">
          <CalendarClock aria-hidden="true" />
          Scheduled · {FREQUENCY_LABELS[current]}
        </Link>
      </Button>
    );
  }
  return (
    <Button variant="outline" onClick={onClick}>
      <CalendarClock aria-hidden="true" />
      Schedule
    </Button>
  );
}
