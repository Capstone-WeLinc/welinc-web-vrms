import { useState } from 'react';
import { Check, ChevronRight, Inbox, SearchX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { DataTable } from '../../../../components/shared/data-table/DataTable';
import type { Column } from '../../../../components/shared/data-table/types';
import { PlateText } from '../../../../components/shared/PlateText';
import { referralLabel, type ReferralRow } from '../../../../lib/api/referralsApi';
import { countText } from '../../../../components/layout/navItems';
import type { TabCounts } from '../../lib/referralFeeds';
import { REFERRAL_TAB_LABEL, REFERRAL_TABS, type ReferralTab } from '../../lib/referrals';
import {
  referralFinding,
  referralGarage,
  referralReceived,
  referralSeverity,
  referralTruckModel,
  referralWaiting,
  type SeverityTone,
} from '../../lib/referralRow';
import { DeclineReferralDialog } from './DeclineReferralDialog';
import { ReferralSheet } from './ReferralSheet';
import { ReferralSteps } from './ReferralSteps';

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
      {finding.text && <span className="line-clamp-2 font-medium text-foreground md:min-w-48">{finding.text}</span>}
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
      className="relative rounded-md font-mono whitespace-nowrap text-primary underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      {row.repairTicket.repairNumber}
    </Link>
  );
}

/** Accept opens the sheet, where the ticket is opened prefilled or the findings join an open one. */
function AnswerCell({ row, onAccept, onDecline }: { row: ReferralRow; onAccept: (row: ReferralRow) => void; onDecline: (row: ReferralRow) => void }) {
  const name = `${referralLabel(row)}, ${row.vehiclePlate}`;
  return (
    // Above the phone card's stretched button, and never the row's own click
    <span className="relative flex gap-1.5 md:justify-end" onClick={(event) => event.stopPropagation()}>
      <Button variant="outline" size="sm" className="max-md:h-11 max-md:flex-1" aria-label={`Decline ${name}`} onClick={() => onDecline(row)}>
        Decline
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="bg-info-bg text-primary hover:bg-accent max-md:h-11 max-md:flex-1"
        aria-label={`Accept ${name}`}
        onClick={() => onAccept(row)}
      >
        <Check aria-hidden="true" />
        Accept
      </Button>
    </span>
  );
}

type Answers = { onAccept: (row: ReferralRow) => void; onDecline: (row: ReferralRow) => void };

function referralColumns(rows: ReferralRow[], now: number, showGarage: boolean, answers: Answers): Column<ReferralRow>[] {
  const columns: (Column<ReferralRow> | false)[] = [
    { id: 'truck', header: 'Truck', mobile: 'title', cell: (r) => <TruckCell row={r} /> },
    { id: 'finding', header: 'Findings', mobile: 'subtitle', cell: (r) => <FindingCell row={r} /> },
    // VMMS sends no severity yet, so the column shows only once a row has one
    rows.some((r) => referralSeverity(r)) && { id: 'severity', header: 'Severity', mobile: 'badge', cell: (r) => <SeverityCell row={r} /> },
    showGarage && { id: 'garage', header: 'Garage', mobile: 'field', cell: (r) => referralGarage(r) ?? none },
    { id: 'received', header: 'Received', mobile: 'field', cell: (r) => <ReceivedCell row={r} now={now} /> },
    // design.md "Tables": a column empty for every row hides (waiting referrals have no ticket yet)
    rows.some((r) => r.repairTicket) && { id: 'ticket', header: 'Ticket', mobile: 'field', cell: (r) => <TicketCell row={r} /> },
    rows.some((r) => r.status === 'WAITING') && {
      id: 'answer',
      header: 'Answer',
      align: 'end',
      mobile: 'field',
      mobileWide: true,
      className: 'w-52',
      cell: (r) => (r.status === 'WAITING' ? <AnswerCell row={r} {...answers} /> : null),
    },
  ];
  return columns.filter((column): column is Column<ReferralRow> => column !== false);
}

/** Waiting is red while any wait, as in the sidebar; the answered tabs are plain numbers. */
function TabCount({ tab, count }: { tab: ReferralTab; count: number | null }) {
  if (count === null) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'text-caption tabular-nums',
          tab === 'WAITING' && count > 0
            ? 'rounded-full bg-destructive px-1.5 font-semibold text-destructive-foreground'
            : 'font-medium text-muted-foreground',
        )}
      >
        {countText(count)}
      </span>
      <span className="sr-only">
        , {count} referrals {REFERRAL_TAB_LABEL[tab].toLowerCase()}
      </span>
    </>
  );
}

type Props = {
  tab: ReferralTab;
  onTabChange: (tab: ReferralTab) => void;
  /** The referral whose sheet is open, from the address (`?referral=`). */
  openId: string | null;
  onOpenChange: (id: string | null) => void;
  /** With one garage picked every row would repeat it. */
  showGarage: boolean;
  now: number;
  list: {
    state: 'loading' | 'error' | 'ready';
    rows: ReferralRow[];
    /** Waiting only: the rows run oldest first. */
    oldestFirst: boolean;
    /** Null until a list has loaded; a tab's own is null when the server doesn't count it. */
    counts: TabCounts | null;
    errorMessage?: string;
    retry: () => void;
    hasMore: boolean;
    loadingMore: boolean;
    moreError: string | null;
    loadMore: () => void;
  };
};

/**
 * Spec 0029, AC-7 and list board r1, Referrals A: one row per referral with what a chief triages
 * on, Accept and Decline on the row, and what happens next when the page is nearly empty.
 */
export function ReferralsView({ tab, onTabChange, openId, onOpenChange, showGarage, now, list }: Props) {
  const [declining, setDeclining] = useState<ReferralRow | null>(null);
  const answers: Answers = { onAccept: (row) => onOpenChange(row.id), onDecline: setDeclining };
  const ready = list.state === 'ready';

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl aria-label="Referrals" className="self-start" value={tab} onValueChange={(next) => onTabChange(next as ReferralTab)}>
        {REFERRAL_TABS.map((value) => (
          <SegmentedControlItem key={value} value={value}>
            {REFERRAL_TAB_LABEL[value]}
            <TabCount tab={value} count={list.counts?.[value] ?? null} />
          </SegmentedControlItem>
        ))}
      </SegmentedControl>

      <DataTable
        errorKind="page"
        columns={referralColumns(list.rows, now, showGarage, answers)}
        rows={list.rows}
        getRowId={(row) => row.id}
        state={list.state}
        onRetry={list.retry}
        errorMessage={list.errorMessage}
        label="Referrals"
        onRowClick={(row) => onOpenChange(row.id)}
        empty={
          tab === 'WAITING'
            ? {
                title: 'No referrals waiting',
                description: 'When a VMMS inspection sends a truck for repair, it shows up here.',
                icon: Inbox,
                action: (
                  <Button variant="link" onClick={() => onTabChange('ACCEPTED')}>
                    See accepted referrals
                    <ChevronRight aria-hidden="true" />
                  </Button>
                ),
              }
            : {
                title: `No referrals ${REFERRAL_TAB_LABEL[tab].toLowerCase()}`,
                icon: SearchX,
              }
        }
      />

      {ready && tab === 'WAITING' && list.rows.length > 1 && (
        <p className="text-small text-muted-foreground">
          {list.oldestFirst ? 'Sorted oldest first.' : 'Sorted newest first.'} Past a day a referral turns red.
        </p>
      )}
      {ready && tab === 'WAITING' && list.rows.length <= 1 && <ReferralSteps />}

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
      {declining && (
        // A fresh reason per referral
        <DeclineReferralDialog
          key={declining.id}
          referral={declining}
          open
          onOpenChange={(open) => !open && setDeclining(null)}
          onDeclined={list.retry}
        />
      )}
    </div>
  );
}
