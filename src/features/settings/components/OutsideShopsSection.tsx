import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { DetailSection } from '../../../components/shared/DetailSection';
import { ErrorState } from '../../../components/shared/ErrorState';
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
import { contactText, daysText, JOB_STATE_LABEL, onTimeText, SHOP_PERIODS } from '../lib/outsideShops';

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
      <DetailSection title="Outside shops">
        <p className="text-body text-muted-foreground">Outside shops need access to every ticket. Ask an Admin.</p>
      </DetailSection>
    );
  }
  const current = load && load.period === period && load.attempt === attempt ? load : null;
  const listed = current && 'list' in current ? current.list.shops.filter((s) => s.listed) : [];
  const unlisted = current && 'list' in current ? current.list.shops.filter((s) => !s.listed) : [];

  return (
    <div className="flex flex-col gap-4">
      <DetailSection title="Outside shops">
        <p className="-mt-2 text-body text-muted-foreground">Shops are added and changed in VMMS. VRMS shows how each one does on your jobs.</p>
        <SegmentedControl value={period} onValueChange={(v) => setPeriod(v as ShopPeriod)} aria-label="Jobs sent in">
          {SHOP_PERIODS.map((p) => (
            <SegmentedControlItem key={p.value} value={p.value}>
              {p.label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        {current && 'list' in current && current.list.stale && (
          <p className="text-caption text-warning">
            {current.list.vmmsReached
              ? 'VMMS didn’t answer just now, so this is the list it gave last.'
              : 'VMMS can’t be reached, so only shops with VRMS jobs show.'}
          </p>
        )}
        {!current ? (
          <p className="text-body text-muted-foreground">Loading shops</p>
        ) : 'error' in current ? (
          <ErrorState kind="tile" subject="list" title="Outside shops didn’t load" message={current.error} onRetry={() => setAttempt((n) => n + 1)} />
        ) : listed.length === 0 && unlisted.length === 0 ? (
          <p className="text-body text-muted-foreground">VMMS lists no outside shops yet.</p>
        ) : (
          <ShopList shops={listed} onOpen={setOpen} />
        )}
      </DetailSection>
      {unlisted.length > 0 && (
        <DetailSection title="No longer listed in VMMS">
          <ShopList shops={unlisted} onOpen={setOpen} />
        </DetailSection>
      )}
      {open && <ShopJobsDialog shop={open} garageId={garageId} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ShopList({ shops, onOpen }: { shops: ShopNumbers[]; onOpen: (shop: ShopNumbers) => void }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {shops.map((shop) => (
        <li key={shop.vmmsProviderId} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <Button variant="link" className="h-auto min-h-11 p-0 text-left text-group font-semibold whitespace-normal md:min-h-0" onClick={() => onOpen(shop)}>
              {shop.name}
            </Button>
            {shop.atShopNow > 0 && <span className="text-caption font-medium text-muted-strong">{shop.atShopNow} at the shop now</span>}
          </div>
          {shop.listed && <p className="text-caption break-words text-muted-foreground">{contactText(shop.contact)}</p>}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-body sm:grid-cols-5">
            <Stat label="Jobs sent" value={String(shop.jobsSent)} />
            <Stat label="Average time" value={daysText(shop)} />
            <Stat label="On time" value={onTimeText(shop.onTimeShare)} />
            {shop.spend != null && <Stat label="Spend" value={formatPeso(shop.spend)} />}
            <Stat label="Sent back" value={String(shop.sentBack)} />
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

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
        !error && <p className="text-body text-muted-foreground">Loading jobs</p>
      ) : rows.length === 0 ? (
        <p className="text-body text-muted-foreground">No jobs sent to this shop yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {rows.map((job) => (
            <li key={job.jobId} className="flex flex-col gap-0.5 py-2">
              <p className="text-body">
                <Link to={`/repairs/${job.ticketId}`} className="font-mono font-medium underline-offset-2 hover:underline">
                  {job.jobOrderNumber}
                </Link>
                <span className="text-muted-foreground">, {job.plate}, {JOB_STATE_LABEL[job.state]}</span>
              </p>
              <p className="text-caption text-muted-foreground tabular-nums">
                Sent {formatShortDate(job.sentAt)}, expected {formatShortDate(job.expectedAt)}
                {job.returnedAt ? `, returned ${formatShortDate(job.returnedAt)}` : ''}
                {job.finalCost != null ? `, ${formatPeso(job.finalCost)}` : ''}
              </p>
            </li>
          ))}
        </ul>
      )}
      {next && (
        <Button variant="outline" size="sm" className="mt-2 self-start" loading={loadingMore} onClick={() => void more()}>
          Show more
        </Button>
      )}
    </ResponsiveDialog>
  );
}
