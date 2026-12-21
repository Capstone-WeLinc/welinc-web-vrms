import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Info, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { Column } from '../../../components/shared/data-table/types';
import { PlateText } from '../../../components/shared/PlateText';
import { ResponsiveDialog } from '../../../components/shared/ResponsiveDialog';
import { getApiErrorMessage } from '../../../lib/api/errors';
import {
  getOutsideShopNumbers,
  getShopJobs,
  type OutsideShopsList,
  type ShopJobRow,
  type ShopNumbers,
  type ShopPeriod,
} from '../../../lib/api/outsourceApi';
import { useGaragePicker } from '../../garages/useGaragePicker';
import { useCan } from '../../../lib/permissions/usePermissions';
import { formatPeso, formatShortDate } from '../../../lib/utils/format';
import { inSlot, useSettingsSlots } from '../hooks/useSettingsSlots';
import { findRows } from '../lib/lookupRows';
import { averageDays, dialable, JOB_STATE_LABEL, NO_CONTACT, NO_RETURNS, onTimeText, SHOP_PERIODS, SHOP_SEARCH_FROM } from '../lib/outsideShops';
import { FindInput } from './FindInput';
import { SettingsCard } from './SettingsCard';
import { SettingsTable } from './SettingsTable';

type Load = { period: ShopPeriod; attempt: number } & ({ list: OutsideShopsList } | { error: string });

/**
 * Spec 0038, 0001 AC-9 to AC-12: VMMS's outside shops, read only, beside the numbers only VRMS has.
 * Shops are added and changed in VMMS; opening one lists its jobs.
 */
export function OutsideShopsSection() {
  const seesAll = useCan('ticket.view_all');
  const { garageId } = useGaragePicker();
  const [period, setPeriod] = useState<ShopPeriod>('quarter');
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<Load | null>(null);
  const [open, setOpen] = useState<ShopNumbers | null>(null);
  const [query, setQuery] = useState('');
  const slots = useSettingsSlots();

  useEffect(() => {
    if (!seesAll) return;
    let cancelled = false;
    getOutsideShopNumbers(period, garageId).then(
      (list) => !cancelled && setLoad({ period, attempt, list }),
      (err: unknown) => !cancelled && setLoad({ period, attempt, error: getApiErrorMessage(err, 'The outside shops didn’t load.') }),
    );
    return () => {
      cancelled = true;
    };
  }, [period, attempt, seesAll, garageId]);

  if (!seesAll) {
    return (
      <SettingsCard title="Shops">
        <p className="border-t border-divider px-4 py-3.5 text-body text-muted-foreground md:px-5">Outside shops need access to every ticket. Ask an Admin.</p>
      </SettingsCard>
    );
  }
  const current = load && load.period === period && load.attempt === attempt ? load : null;
  const list = current && 'list' in current ? current.list : null;
  const shops = list?.shops ?? [];
  const searchable = shops.length >= SHOP_SEARCH_FROM;
  const found = searchable ? findRows(shops, query, (s) => [s.name, s.contact?.contactPerson, s.contact?.address].filter(Boolean).join(' ')) : shops;
  const unlisted = found.filter((s) => !s.listed);
  const searching = searchable && query.trim() !== '';

  return (
    <div className="flex flex-col gap-4">
      {searchable && inSlot(slots.search, <FindInput label="Find a shop" value={query} onChange={setQuery} />)}
      <SegmentedControl value={period} onValueChange={(v) => setPeriod(v as ShopPeriod)} aria-label="Jobs sent in" className="h-11 max-sm:w-full sm:self-start md:h-10">
        {SHOP_PERIODS.map((p) => (
          <SegmentedControlItem key={p.value} value={p.value} className="max-sm:flex-auto max-sm:px-1.5">
            <span>
              {p.value === 'quarter' ? (
                <>
                  <span className="max-sm:sr-only">Last </span>3 months
                </>
              ) : (
                p.label
              )}
            </span>
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {list?.stale && (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-body text-muted-foreground">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {list.vmmsReached ? 'VMMMS didn’t answer just now, so this is the list it gave last.' : 'VMMMS can’t be reached, so only shops with VRMS jobs show.'}
        </p>
      )}
      <SettingsCard title="Shops in VMMMS" help="Shops are added and changed in VMMMS. Open one to see its jobs.">
        <ShopTable
          label="Shops in VMMMS"
          shops={found.filter((s) => s.listed)}
          state={!current ? 'loading' : 'error' in current ? 'error' : 'ready'}
          errorMessage={current && 'error' in current ? current.error : undefined}
          onRetry={() => setAttempt((n) => n + 1)}
          empty={searching ? 'No shop here matches.' : 'VMMMS lists no outside shops yet.'}
          onOpen={setOpen}
        />
      </SettingsCard>
      {unlisted.length > 0 && (
        <SettingsCard title="No longer listed in VMMMS" help="You sent them jobs before, so their numbers stay.">
          <ShopTable label="No longer listed in VMMMS" shops={unlisted} state="ready" empty="" onOpen={setOpen} />
        </SettingsCard>
      )}
      {open && <ShopJobsDialog shop={open} garageId={garageId} onClose={() => setOpen(null)} />}
    </div>
  );
}

const NO_RETURNS_TEXT = <span className="text-muted-foreground">{NO_RETURNS}</span>;

function Days({ shop }: { shop: ShopNumbers }) {
  const days = averageDays(shop);
  if (!days) return NO_RETURNS_TEXT;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5 md:flex-col md:items-end">
      {days.took} <span className="text-small text-muted-foreground">{days.promised}</span>
    </span>
  );
}

const onTime = (shop: ShopNumbers) => (shop.onTimeShare == null ? NO_RETURNS_TEXT : onTimeText(shop.onTimeShare));
const spend = (amount: number) => <span className="font-mono text-small font-medium">{formatPeso(amount)}</span>;

/** The contact VMMS has, with a number that can be tapped to call. */
export function ShopContact({ contact }: { contact: ShopNumbers['contact'] }) {
  if (!contact) return NO_CONTACT;
  const number = dialable(contact.phone);
  const parts: ReactNode[] = [
    contact.contactPerson,
    number ? (
      <a key="phone" href={`tel:${number}`} className="-my-2.5 inline-block rounded-sm py-2.5 font-medium whitespace-nowrap text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
        {contact.phone}
      </a>
    ) : (
      contact.phone
    ),
    contact.address,
  ].filter(Boolean);
  return parts.map((part, i) => (
    <Fragment key={i}>
      {i > 0 && ', '}
      {part}
    </Fragment>
  ));
}

function ShopStat({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col', wide ? 'col-span-3' : 'col-span-2')}>
      <dt className="text-small text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

/** The spend column shows only when the server sent spend (it needs a costs key). */
function shopColumns(withSpend: boolean, onOpen: (shop: ShopNumbers) => void): Column<ShopNumbers>[] {
  const name = (shop: ShopNumbers) => (
    <Button variant="link" className="h-auto justify-start p-0 text-left whitespace-normal max-md:min-h-11" onClick={() => onOpen(shop)}>
      {shop.name}
    </Button>
  );
  return [
    {
      id: 'shop',
      header: 'Shop',
      mobile: 'title',
      cell: (shop) => (
        <div className="flex flex-col items-start py-1.5">
          {name(shop)}
          {shop.listed && (
            <span className="text-small text-muted-foreground">
              <ShopContact contact={shop.contact} />
            </span>
          )}
        </div>
      ),
      mobileCell: name,
    },
    {
      id: 'now',
      header: 'At the shop now',
      desktop: 'hidden',
      mobile: 'badge',
      cell: (shop) =>
        shop.atShopNow > 0 && (
          <span className="flex min-h-11 items-center">
            <Badge>{shop.atShopNow} there now</Badge>
          </span>
        ),
    },
    {
      id: 'jobs',
      header: 'Jobs sent',
      align: 'end',
      mobile: 'hidden',
      className: 'whitespace-nowrap',
      cell: (shop) => (
        <span className="inline-flex flex-col items-end">
          {shop.jobsSent}
          {shop.atShopNow > 0 && <span className="text-small text-muted-foreground">{shop.atShopNow} there now</span>}
        </span>
      ),
    },
    { id: 'days', header: 'Average time', align: 'end', mobile: 'hidden', className: 'whitespace-nowrap', cell: (shop) => <Days shop={shop} /> },
    { id: 'onTime', header: 'On time', align: 'end', mobile: 'hidden', cell: (shop) => (shop.onTimeShare == null ? <span className="text-muted-foreground">—</span> : onTimeText(shop.onTimeShare)) },
    { id: 'sentBack', header: 'Sent back', align: 'end', mobile: 'hidden', cell: (shop) => shop.sentBack },
    ...(withSpend ? [{ id: 'spend', header: 'Spend', align: 'end', mobile: 'hidden', cell: (shop) => (shop.spend == null ? '—' : spend(shop.spend)) } satisfies Column<ShopNumbers>] : []),
    {
      id: 'phone',
      header: 'Numbers',
      desktop: 'hidden',
      mobile: 'subtitle',
      cell: (shop) => (
        <div className="-mt-2 flex flex-col gap-2.5">
          {shop.listed && (
            <p className="text-small text-muted-foreground">
              <ShopContact contact={shop.contact} />
            </p>
          )}
          {/* A shop with no job at all needs one line, not five zeros */}
          {shop.jobsSent === 0 && shop.atShopNow === 0 && shop.closedJobs === 0 ? (
            <p className="text-small text-muted-foreground">No jobs in this time.</p>
          ) : (
            <dl className="grid grid-cols-6 gap-x-3 gap-y-2">
              <ShopStat label="Jobs sent">{shop.jobsSent}</ShopStat>
              <ShopStat label="On time">{onTime(shop)}</ShopStat>
              <ShopStat label="Sent back">{shop.sentBack}</ShopStat>
              <ShopStat label="Average time" wide>
                <Days shop={shop} />
              </ShopStat>
              {shop.spend != null && (
                <ShopStat label="Spend" wide>
                  {spend(shop.spend)}
                </ShopStat>
              )}
            </dl>
          )}
        </div>
      ),
    },
  ];
}

function ShopTable({
  label,
  shops,
  state,
  errorMessage,
  onRetry,
  empty,
  onOpen,
}: {
  label: string;
  shops: ShopNumbers[];
  state: 'loading' | 'error' | 'ready';
  errorMessage?: string;
  onRetry?: () => void;
  empty: string;
  onOpen: (shop: ShopNumbers) => void;
}) {
  return (
    <SettingsTable
      flush
      label={label}
      columns={shopColumns(
        shops.some((s) => s.spend != null),
        onOpen,
      )}
      rows={shops}
      getRowId={(s) => s.vmmsProviderId}
      state={state}
      errorMessage={errorMessage}
      onRetry={onRetry}
      empty={{ title: empty, icon: Store }}
    />
  );
}

const JOB_STATE_BADGE = {
  AT_SHOP: 'default',
  AWAITING_APPROVAL: 'warning',
  CLOSED: 'success',
  PULLED_BACK: 'secondary',
  CANCELLED: 'secondary',
} as const satisfies Record<ShopJobRow['state'], string>;

/** 0001 AC-12: the shop's jobs, newest first, 20 at a time. */
function ShopJobsDialog({ shop, garageId, onClose }: { shop: ShopNumbers; garageId?: string; onClose: () => void }) {
  const [rows, setRows] = useState<ShopJobRow[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getShopJobs(shop.vmmsProviderId, undefined, garageId).then(
      (page) => {
        if (cancelled) return;
        setRows(page.data);
        setNext(page.nextCursor);
      },
      (err: unknown) => !cancelled && setError(getApiErrorMessage(err, 'The jobs didn’t load.')),
    );
    return () => {
      cancelled = true;
    };
  }, [shop.vmmsProviderId, garageId]);

  const more = async () => {
    if (!next) return;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await getShopJobs(shop.vmmsProviderId, next, garageId);
      setRows((prev) => [...(prev ?? []), ...page.data]);
      setNext(page.nextCursor);
    } catch (err) {
      setError(getApiErrorMessage(err, 'The next jobs didn’t load.'));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <ResponsiveDialog open onOpenChange={(o) => !o && onClose()} title={shop.name} description="Jobs sent to this shop, newest first.">
      {error && <p className="text-body text-destructive">{error}</p>}
      {!rows ? (
        !error && (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading jobs">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        )
      ) : rows.length === 0 ? (
        <p className="text-body text-muted-foreground">No jobs sent to this shop yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-divider">
          {rows.map((job) => (
            <li key={job.jobId} className="flex flex-col gap-1 py-3 first:pt-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <Link
                  to={`/repairs/${job.ticketId}`}
                  className="-my-2 rounded-sm py-2 font-mono text-small font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {job.jobOrderNumber}
                </Link>
                <PlateText plate={job.plate} />
                <Badge variant={JOB_STATE_BADGE[job.state]} className="ml-auto">
                  {JOB_STATE_LABEL[job.state]}
                </Badge>
              </div>
              <p className="text-small text-muted-foreground tabular-nums">
                Sent {formatShortDate(job.sentAt)}, expected {formatShortDate(job.expectedAt)}
                {job.returnedAt ? `, returned ${formatShortDate(job.returnedAt)}` : ''}
                {job.finalCost != null && (
                  <>
                    {', '}
                    <span className="font-mono font-medium text-foreground">{formatPeso(job.finalCost)}</span>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <Button variant="outline" size="sm" className="mt-2 h-11 self-start md:h-9" loading={loadingMore} onClick={() => void more()}>
          Show more
        </Button>
      )}
    </ResponsiveDialog>
  );
}
