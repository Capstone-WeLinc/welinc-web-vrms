import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../../../context/toast';
import { useCan } from '../../../lib/permissions/usePermissions';
import { useGaragePickStore } from '../../garages/garagePickerStore';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { AuditPanel, type ShowOnly } from '../components/AuditPanel';
import { AuditTable } from '../components/AuditTable';
import { DeliveriesTab } from '../components/DeliveriesTab';
import { PanelShell } from '../components/PanelShell';
import { AuditToolbar, FilterChips } from '../components/AuditToolbar';
import { useFixtureAudit } from '../hooks/useFixtureAudit';
import { useFixtureDeliveries } from '../hooks/useFixtureDeliveries';
import { usePanelKeys } from '../hooks/usePanelKeys';
import {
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
  const [today] = useState(() => manilaDay(new Date()));
  const audit = useFixtureAudit(filters, today, garageName);
  const deliveries = useFixtureDeliveries(address.delivery, today, garageName);

  const update = useCallback(
    (patch: Partial<AuditAddress>) =>
      setSearchParams((current) => toParams({ ...parseAddress(current), ...patch }), { replace: true }),
    [setSearchParams],
  );
  const setFilters = (patch: Partial<AuditFilterState>) => update({ filters: { ...filters, ...patch } });
  const setSearchText = useCallback(
    (q: string) =>
      setSearchParams(
        (current) => {
          const now = parseAddress(current);
          return toParams({ ...now, filters: { ...now.filters, q } });
        },
        { replace: true },
      ),
    [setSearchParams],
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
  const detail = openId ? audit.detailOf(openId) : null;
  const index = audit.rows.findIndex((row) => row.id === openId);
  const openRow = useCallback((row: string | null) => update({ row }), [update]);
  const close = useCallback(() => openRow(null), [openRow]);
  const previousId = index > 0 ? audit.rows[index - 1].id : null;
  const nextId = index >= 0 ? audit.rows[index + 1]?.id : undefined;
  const nav = {
    onPrevious: previousId ? () => openRow(previousId) : undefined,
    onNext: nextId ? () => openRow(nextId) : undefined,
    onClose: close,
  };
  const headingRef = usePanelKeys({ openId, ...nav });

  const openNearby = (id: string) => {
    if (audit.rows.some((row) => row.id === id)) return openRow(id);
    const target = audit.detailOf(id);
    if (!target?.truck) return openRow(id);
    const next = jumpFilters(manilaDay(target.at), today, target.truck.id);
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
    update({ filters: { ...DEFAULT_FILTERS, ...dates, ...only } });
  };

  const end = (
    <div className="flex flex-col items-center gap-1 px-4 py-5 text-center text-small text-muted-foreground">
      {picker.single && garageName && <p>Only changes on {garageName} tickets. Changes not about a ticket show under All garages.</p>}
      {isRecentPeriod(filters.period) ? (
        <p>
          Older changes:{' '}
          <Button variant="link" className="h-auto p-0" onClick={() => setFilters({ period: '30d', from: '', to: '' })}>
            show the last 30 days
          </Button>
        </p>
      ) : (
        <p>That is everything for these dates</p>
      )}
    </div>
  );

  return (
    <Tabs
      value={address.view}
      onValueChange={(view) => update({ view: view as AuditTab, row: null })}
      className="flex flex-col gap-3 md:h-below-topbar"
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b">
        <h1 className="pb-2 text-title text-foreground">Audit log</h1>
        <TabsList>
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
        <AuditToolbar
          filters={filters}
          choices={audit.choices}
          today={today}
          count={audit.rows.length}
          onChange={setFilters}
          onSearch={setSearchText}
          onCopyLink={copyLink}
          onExport={canExport ? () => showToast('Audit log exported', 'success') : undefined}
        />
        <FilterChips filters={filters} choices={audit.choices} onChange={(next) => update({ filters: next })} />
        <div className="flex min-h-0 flex-1 gap-3.5">
          <section aria-label="Changes" className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
            <AuditTable
              rows={audit.rows}
              today={today}
              openId={openId}
              panelOpen={!!openId}
              singleGarage={picker.single}
              onOpen={openRow}
              end={end}
            />
          </section>
          {detail && (
            <AuditPanel detail={detail} headingRef={headingRef} onOpenNearby={openNearby} onShowOnly={showOnly} {...nav} />
          )}
          {openId && !detail && (
            <PanelShell title="Change" rowKey={openId} headingRef={headingRef} onClose={close}>
              <p className="text-body text-muted-foreground">This change isn’t available.</p>
            </PanelShell>
          )}
        </div>
      </TabsContent>
      <TabsContent value="deliveries" className="flex min-h-0 flex-col gap-2.5">
        <DeliveriesTab
          data={deliveries}
          filters={address.delivery}
          openId={address.view === 'deliveries' ? address.row : null}
          canRespond={canRespond}
          onFilter={(delivery) => update({ delivery })}
          onOpen={openRow}
        />
      </TabsContent>
    </Tabs>
  );
}
