import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ErrorState } from '../../../components/shared/ErrorState';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { showToast } from '../../../context/toast';
import { useCan } from '../../../lib/permissions/usePermissions';
import { useGaragePickStore } from '../../garages/garagePickerStore';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { AuditFilterSheet } from '../components/AuditFilterSheet';
import { AuditPanel, type ShowOnly } from '../components/AuditPanel';
import { AuditEmpty, TableSkeleton } from '../components/AuditStates';
import { AuditTable } from '../components/AuditTable';
import { DeliveriesTab } from '../components/DeliveriesTab';
import { AuditToolbar, FilterChips } from '../components/AuditToolbar';
import { useAuditChoices } from '../hooks/useAuditChoices';
import { useAuditExport } from '../hooks/useAuditExport';
import { useAuditLog } from '../hooks/useAuditLog';
import { useAuditRow } from '../hooks/useAuditRow';
import { useDeliveries } from '../hooks/useDeliveries';
import { usePanelKeys } from '../hooks/usePanelKeys';
import {
  apiParams,
  DEFAULT_FILTERS,
  isRecentPeriod,
  jumpFilters,
  manilaDay,
  parseAddress,
  takeLegacyAuditGarage,
  toParams,
  type AuditAddress,
  type AuditFilterState,
  type AuditTab,
} from '../lib/auditQuery';

export function AuditLogsPage() {
  // Spec 0045: the tab, the filters and the open row live in the address; the garage is the picker's
  const [searchParams, setSearchParams] = useSearchParams();
  const address = parseAddress(searchParams);
  const { filters } = address;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const picker = useGaragePicker();
  const garageName = picker.garageId ? picker.label : undefined;
  const canExport = useCan('reports.export');
  const canRespond = useCan('integration.respond');
  const phone = useIsMobile();
  // A row opened on a phone pushes one history entry, marked so Back and Close both undo it
  const { state: historyState } = useLocation();
  const pushed = !!(historyState as { auditRow?: boolean } | null)?.auditRow;
  const [today] = useState(() => manilaDay(new Date()));
  const audit = useAuditLog(filters, today, picker.garageId);
  const { choices, retry: retryChoices } = useAuditChoices(picker.garageId);
  const exporter = useAuditExport();
  const deliveries = useDeliveries(address.delivery, picker.garageId, address.view === 'deliveries');

  const update = useCallback(
    (patch: Partial<AuditAddress>) =>
      setSearchParams((current) => toParams({ ...parseAddress(current), ...patch }), { replace: true, state: historyState }),
    [setSearchParams, historyState],
  );
  const setFilters = (patch: Partial<AuditFilterState>) => update({ filters: { ...filters, ...patch } });
  const setSearchText = useCallback(
    (q: string) =>
      setSearchParams(
        (current) => {
          const now = parseAddress(current);
          return toParams({ ...now, filters: { ...now.filters, q } });
        },
        { replace: true, state: historyState },
      ),
    [setSearchParams, historyState],
  );

  // AC-11: an old garageId link is handed to the picker, then leaves the address
  const { mode, garages, setGarage } = picker;
  useEffect(() => {
    if (mode === 'none') return;
    const taken = takeLegacyAuditGarage(search, garages);
    if (!taken) return;
    if (taken.garageId && mode === 'menu') setGarage(taken.garageId);
    navigate({ pathname, search: taken.search }, { replace: true });
  }, [search, pathname, mode, garages, setGarage, navigate]);

  // AC-26: changing the pick closes the panel
  useEffect(() => useGaragePickStore.subscribe(() => update({ row: null })), [update]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(
      () => showToast('Link copied', 'success'),
      () => showToast('The link didn’t copy', 'error'),
    );
  };

  // The open change: up and down walk the loaded list, and are off for a row that isn't in it
  const openId = address.view === 'timeline' ? address.row : null;
  const row = useAuditRow(openId);
  const detail = row.status === 'ready' ? row.detail : null;
  const index = audit.rows.findIndex((item) => item.id === openId);
  const openRow = useCallback(
    (next: string | null) => {
      if (phone && next && !address.row) {
        setSearchParams((current) => toParams({ ...parseAddress(current), row: next }), { state: { auditRow: true } });
      } else if (!next && pushed) navigate(-1);
      else update({ row: next });
    },
    [phone, address.row, pushed, setSearchParams, navigate, update],
  );
  const close = useCallback(() => openRow(null), [openRow]);

  // AC-14: a link to a row inside a run answers as the run, so the address takes the run's id
  const runId = detail && detail.id !== openId ? detail.id : null;
  useEffect(() => {
    if (runId) update({ row: runId });
  }, [runId, update]);

  const previousId = index > 0 ? audit.rows[index - 1].id : null;
  const nextId = index >= 0 ? audit.rows[index + 1]?.id : undefined;
  // Past the last loaded row, the next page loads first
  const nextPage = index >= 0 && !nextId && audit.hasOlder;
  const nav = {
    onPrevious: previousId ? () => openRow(previousId) : undefined,
    onNext: nextId
      ? () => openRow(nextId)
      : nextPage
        ? () => void audit.loadOlder().then((rows) => rows?.[0] && openRow(rows[0].id))
        : undefined,
    onClose: close,
  };
  const headingRef = usePanelKeys({ openId, ...nav });

  // On this ticket: every row there is about the open row's truck
  const openNearby = (id: string, at: string) => {
    if (audit.rows.some((item) => item.id === id) || !detail?.truck) return openRow(id);
    const next = jumpFilters(manilaDay(at), today, detail.truck.id);
    update({ filters: next, row: id });
    showToast(next.period === '30d' ? 'Showing this truck, last 30 days' : `Showing this truck since ${next.from}`, 'info');
  };

  // Show only this keeps the dates and replaces every other filter
  const showOnly = (what: ShowOnly) => {
    if (!detail) return;
    const dates = { period: filters.period, from: filters.from, to: filters.to };
    const only =
      what === 'person'
        ? { people: [detail.actor.id ?? detail.actor.source] }
        : what === 'truck'
          ? { vehicleId: detail.truck?.id ?? '' }
          : { change: [detail.type] };
    // On a phone the panel covers the list, so it closes to show the result
    update({ filters: { ...DEFAULT_FILTERS, ...dates, ...only }, ...(phone && { row: null }) });
  };

  const end = (
    <div className="flex flex-col items-center gap-1 px-4 py-5 text-center text-small text-muted-foreground">
      {audit.olderFailed && (
        <p role="alert">
          Older changes didn’t load.{' '}
          <Button variant="link" className="h-auto p-0 max-md:min-h-11" onClick={() => void audit.loadOlder()}>
            Try again
          </Button>
        </p>
      )}
      {audit.hasOlder && !audit.olderFailed && <p>Loading older changes…</p>}
      {!audit.hasOlder && picker.single && garageName && <p>Only changes on {garageName} tickets. Changes not about a ticket show under All garages.</p>}
      {audit.hasOlder ? null : isRecentPeriod(filters.period) ? (
        <p>
          Older changes:{' '}
          <Button variant="link" className="h-auto p-0 max-md:min-h-11" onClick={() => setFilters({ period: '30d', from: '', to: '' })}>
            show the last 30 days
          </Button>
        </p>
      ) : (
        <p>That is everything for these dates</p>
      )}
    </div>
  );

  const count = audit.status === 'ready' ? audit.total : null;
  let table;
  if (audit.status === 'loading') table = <TableSkeleton />;
  else if (audit.status === 'error') {
    table = (
      <ErrorState
        kind="page"
        title="The audit log didn’t load"
        message="Your filters are kept. Check your connection, then try again."
        onRetry={audit.retry}
        reassure={false}
      />
    );
  } else if (!audit.rows.length) {
    table = (
      <AuditEmpty
        recent={isRecentPeriod(filters.period)}
        garageName={garageName}
        onSearch30Days={() => setFilters({ period: '30d', from: '', to: '' })}
        onClearAll={() => update({ filters: DEFAULT_FILTERS })}
        onShowAllGarages={picker.mode === 'menu' ? () => setGarage(null) : undefined}
      />
    );
  } else {
    table = (
      <AuditTable
        rows={audit.rows}
        today={today}
        openId={openId}
        panelOpen={!!openId}
        singleGarage={picker.single}
        phone={phone}
        onOpen={openRow}
        end={end}
        onNearEnd={audit.hasOlder && !audit.olderFailed ? () => void audit.loadOlder() : undefined}
      />
    );
  }

  return (
    <Tabs
      value={address.view}
      onValueChange={(view) => update({ view: view as AuditTab, row: null })}
      className="flex flex-col gap-3 md:h-below-topbar"
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b">
        <h1 className="pb-2 text-title text-foreground">Audit log</h1>
        <TabsList className="max-md:h-11!">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="deliveries">
            Deliveries
            {deliveries.failedCount > 0 && (
              <span className="inline-flex min-w-5 items-center justify-center rounded-md bg-destructive px-1 text-caption text-destructive-foreground tabular-nums">
                {deliveries.failedCount.toLocaleString()}
                <span className="sr-only"> failed</span>
              </span>
            )}
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="timeline" className="flex min-h-0 flex-col gap-2.5">
        {phone ? (
          <AuditFilterSheet
            filters={filters}
            choices={choices}
            today={today}
            count={count}
            onChange={setFilters}
            onSearch={setSearchText}
            onRetryChoices={retryChoices}
          />
        ) : (
          <AuditToolbar
            filters={filters}
            choices={choices}
            onRetryChoices={retryChoices}
            today={today}
            count={count}
            onChange={setFilters}
            onSearch={setSearchText}
            onCopyLink={copyLink}
            onExport={canExport ? () => void exporter.run(apiParams(filters, today, picker.garageId)) : undefined}
            exporting={exporter.busy}
          />
        )}
        <FilterChips filters={filters} choices={choices} onChange={(next) => update({ filters: next })} />
        <div className="flex min-h-0 flex-1 gap-3.5">
          <section aria-label="Changes" className="flex min-h-0 min-w-0 flex-1 flex-col rounded-xl border bg-card md:overflow-hidden">
            {table}
          </section>
          {openId && (
            <AuditPanel
              openId={openId}
              row={row}
              headingRef={headingRef}
              onOpenNearby={openNearby}
              onShowOnly={showOnly}
              {...nav}
            />
          )}
        </div>
      </TabsContent>
      <TabsContent value="deliveries" className="flex min-h-0 flex-col gap-2.5">
        <DeliveriesTab
          data={deliveries}
          filters={address.delivery}
          openId={address.view === 'deliveries' ? address.row : null}
          canRespond={canRespond}
          phone={phone}
          onFilter={(delivery) => update({ delivery })}
          onOpen={openRow}
        />
      </TabsContent>
    </Tabs>
  );
}
