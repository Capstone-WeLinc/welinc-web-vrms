import { Inbox, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { DataTable } from '../../../../components/shared/data-table/DataTable';
import type { Column } from '../../../../components/shared/data-table/types';
import { PlateText } from '../../../../components/shared/PlateText';
import { referralLabel, type ReferralRow, type ReferralStatus } from '../../../../lib/api/referralsApi';
import { REFERRAL_STATUS_LABEL, REFERRAL_STATUSES } from '../../lib/referrals';
import {
  referralFinding,
  referralGarage,
  referralReceived,
  referralSeverity,
  referralTruckModel,
  referralWaiting,
  type SeverityTone,
} from '../../lib/referralRow';
import { ReferralSheet } from './ReferralSheet';

const SEVERITY_CLASS: Record<SeverityTone, string> = {
  critical: 'bg-destructive text-destructive-foreground',
  high: 'bg-priority-high-bg text-highlight-foreground',
  neutral: 'bg-pill-neutral-bg text-muted-strong',
};

const none = <span className="text-muted-foreground">—</span>;

// design.md "Naming a ticket": the plate leads, make and model beside it, the work order below.
function TruckCell({ row }: { row: ReferralRow }) {
  const model = referralTruckModel(row);
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <PlateText plate={row.vehiclePlate} />
        {model && <span className="text-body text-muted-foreground">{model}</span>}
      </span>
      <span translate="no" className="font-mono text-caption whitespace-nowrap text-muted-foreground">
        {referralLabel(row)}
      </span>
    </span>
  );
}

function FindingCell({ row }: { row: ReferralRow }) {
  const finding = referralFinding(row);
  if (!finding.text && !finding.more) return none;
  return (
    <span className="flex flex-col gap-0.5">
      {finding.text && <span className="line-clamp-2 min-w-48 text-foreground">{finding.text}</span>}
      {finding.more && <span className="text-caption text-muted-foreground tabular-nums">{finding.more}</span>}
    </span>
  );
}

function SeverityCell({ row }: { row: ReferralRow }) {
  const severity = referralSeverity(row);
  return severity ? <BadgePill className={SEVERITY_CLASS[severity.tone]}>{severity.label}</BadgePill> : none;
}

function ReceivedCell({ row, now }: { row: ReferralRow; now: number }) {
  const received = referralReceived(row, new Date(now));
  const waiting = referralWaiting(row, now);
  return (
    <span className="flex flex-col gap-0.5 whitespace-nowrap tabular-nums">
      <span>
        {received.date} {received.time}
      </span>
      {waiting && (
        <span className={cn('text-caption', waiting.late ? 'font-medium text-destructive' : 'text-muted-foreground')}>{waiting.text}</span>
      )}
    </span>
  );
}

function TicketCell({ row }: { row: ReferralRow }) {
  if (!row.repairTicket) return none;
  return (
    <Link
      to={`/repairs/${encodeURIComponent(row.repairTicket.id)}`}
      onClick={(event) => event.stopPropagation()}
      translate="no"
      className="rounded-md font-mono whitespace-nowrap text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {row.repairTicket.repairNumber}
    </Link>
  );
}

function referralColumns(rows: ReferralRow[], now: number, showGarage: boolean): Column<ReferralRow>[] {
  const columns: (Column<ReferralRow> | false)[] = [
    { id: 'truck', header: 'Truck', mobile: 'title', cell: (r) => <TruckCell row={r} /> },
    { id: 'finding', header: 'Findings', mobile: 'subtitle', cell: (r) => <FindingCell row={r} /> },
    // VMMS sends no severity yet, so the column shows only once a row has one
    rows.some((r) => referralSeverity(r)) && { id: 'severity', header: 'Severity', mobile: 'badge', cell: (r) => <SeverityCell row={r} /> },
    showGarage && { id: 'garage', header: 'Garage', mobile: 'field', cell: (r) => referralGarage(r) ?? none },
    { id: 'received', header: 'Received', mobile: 'field', cell: (r) => <ReceivedCell row={r} now={now} /> },
    // design.md "Tables": a column empty for every row hides (waiting referrals have no ticket yet)
    rows.some((r) => r.repairTicket) && { id: 'ticket', header: 'Ticket', mobile: 'field', cell: (r) => <TicketCell row={r} /> },
  ];
  return columns.filter((column): column is Column<ReferralRow> => column !== false);
}

type Props = {
  status: ReferralStatus;
  onStatusChange: (status: ReferralStatus) => void;
  /** The referral whose sheet is open, from the address (`?referral=`). */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  /** With one garage picked every row would repeat it. */
  showGarage: boolean;
  now: number;
  list: {
    state: 'loading' | 'error' | 'ready';
    rows: ReferralRow[];
    errorMessage?: string;
    retry: () => void;
    hasMore: boolean;
    loadingMore: boolean;
    moreError: string | null;
    loadMore: () => void;
  };
};

/** Spec 0029, AC-7: Referrals from VMMS, one row per referral with what a chief triages on. */
export function ReferralsView({ status, onStatusChange, openId, onOpenChange, showGarage, now, list }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        aria-label="Referral status"
        className="self-start"
        value={status}
        onValueChange={(next) => onStatusChange(next as ReferralStatus)}
      >
        {REFERRAL_STATUSES.map((value) => (
          <SegmentedControlItem key={value} value={value}>
            {REFERRAL_STATUS_LABEL[value]}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>

      <DataTable
        errorKind="page"
        columns={referralColumns(list.rows, now, showGarage)}
        rows={list.rows}
        getRowId={(row) => row.id}
        state={list.state}
        onRetry={list.retry}
        errorMessage={list.errorMessage}
        label="Referrals from VMMS"
        onRowClick={(row) => onOpenChange(row.id)}
        empty={
          status === 'WAITING'
            ? {
                title: 'No referrals waiting',
                description: 'When a VMMS inspection sends a truck for repair, it shows up here.',
                icon: Inbox,
              }
            : {
                title: `No referrals ${REFERRAL_STATUS_LABEL[status].toLowerCase()}`,
                icon: SearchX,
              }
        }
      />

      {list.state === 'ready' && (list.hasMore || list.moreError) && (
        <div className="flex flex-col items-center gap-2">
          {list.moreError && (
            <p role="alert" className="text-small text-destructive">
              {list.moreError}
            </p>
          )}
          {list.hasMore && (
            <Button variant="outline" onClick={list.loadMore} disabled={list.loadingMore}>
              {list.loadingMore ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </div>
      )}

      <ReferralSheet
        referralId={openId}
        onClose={() => onOpenChange(null)}
        onDecided={() => {
          onOpenChange(null);
          list.retry();
        }}
      />
    </div>
  );
}
