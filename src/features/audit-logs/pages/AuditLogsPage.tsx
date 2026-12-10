import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { showToast } from '../../../context/toast';
import { useCan } from '../../../lib/permissions/usePermissions';
import { useGaragePickStore } from '../../garages/garagePickerStore';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { AuditTable } from '../components/AuditTable';
import { AuditToolbar, FilterChips } from '../components/AuditToolbar';
import { useFixtureAudit } from '../hooks/useFixtureAudit';
import {
  isRecentPeriod,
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
  const [today] = useState(() => manilaDay(new Date()));
  const audit = useFixtureAudit(filters, today, garageName);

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
          <TabsTrigger value="deliveries">Deliveries</TabsTrigger>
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
              openId={address.row}
              panelOpen={false}
              singleGarage={picker.single}
              onOpen={(row) => update({ row })}
              end={end}
            />
          </section>
        </div>
      </TabsContent>
      <TabsContent value="deliveries" />
    </Tabs>
  );
}
