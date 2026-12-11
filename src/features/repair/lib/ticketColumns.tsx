import type { Column } from '../../../components/shared/data-table/types';
import { MechanicProblemBadge } from '../../../components/shared/MechanicProblemBadge';
import { PriorityBadge } from '../../../components/shared/PriorityBadge';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { dueLabel } from '../../../lib/utils/due';
import { formatNearDateTime } from '../../../lib/utils/format';
import type { RepairTicket } from '../../../types';
import {
  BackByCell,
  DueCell,
  HoldReasonCell,
  InForCell,
  IssueCell,
  MechanicCell,
  QuoteCell,
  SentByCell,
  ShopCell,
  TicketId,
  TruckCell,
  TruckName,
  WaitingSinceCell,
} from '../components/list/TicketCells';
import { heldFor } from './hold';
import type { RepairView } from './repairViews';
import { inForLabel, viewColumns, type ViewColumn } from './ticketTable';

export type TicketColumnsOptions = {
  view: RepairView | null;
  /** When the rows were fetched; every time in a cell is measured against it. */
  now: number;
  /** A mechanic only sees their own tickets, so the Mechanic column says nothing new for them. */
  seesAll: boolean;
  /** Spec 0046, AC-14: with one garage picked every row would repeat it. */
  showGarage: boolean;
  /** `ticket.costs.view`: without it outsideQuote is always null, so the Quote column stays off. */
  seesCosts?: boolean;
};

const DASH = <span className="text-muted-foreground">—</span>;

function viewColumn(id: ViewColumn, now: number): Column<RepairTicket> {
  switch (id) {
    case 'holdReason':
      return {
        id,
        header: 'Hold reason',
        cell: (t) => <HoldReasonCell ticket={t} now={now} />,
        mobileCell: (t) => (t.status === 'ON_HOLD' && t.hold ? `${t.hold.reasonName}, ${heldFor(t.hold.startedAt, now)} on hold` : null),
      };
    case 'backBy':
      return {
        id,
        header: 'Back by',
        cell: (t) => <BackByCell ticket={t} now={now} />,
        mobileCell: (t) => (t.status === 'ON_HOLD' && t.hold ? `Back ${formatNearDateTime(t.hold.expectedAt, new Date(now))}` : null),
      };
    case 'sentBy':
      return {
        id,
        header: 'Sent by',
        cell: (t) => <SentByCell ticket={t} />,
        mobileCell: (t) => (t.sentForSignOffByName?.trim() ? <SentByCell ticket={t} prefix="Sent by " /> : null),
      };
    case 'waitingSince':
      return {
        id,
        header: 'Waiting since',
        cell: (t) => <WaitingSinceCell ticket={t} now={now} />,
        mobileCell: (t) => (t.status === 'FOR_VERIFICATION' && t.statusChangedAt ? `Waiting ${heldFor(t.statusChangedAt, now)}` : null),
      };
    case 'shop':
      return { id, header: 'Shop', cell: (t) => <ShopCell ticket={t} />, mobileCell: (t) => t.outsideShopName ?? null };
    case 'quote':
      return {
        id,
        header: 'Quote',
        align: 'end',
        cell: (t) => <QuoteCell ticket={t} />,
        mobileCell: (t) =>
          typeof t.outsideQuote === 'number' && Number.isFinite(t.outsideQuote) ? <QuoteCell ticket={t} prefix="Quote " /> : null,
      };
  }
}

/**
 * The ticket table's columns (ticket table proposal, items 1 to 6). They depend on the view and the
 * viewer only, never on the rows, so a view's table keeps its shape. On phones (`variant="rows"`):
 * plate and status, the issue with its flags, then priority, mechanic, due and In for, the ID last.
 */
export function ticketColumns({ view, now, seesAll, showGarage, seesCosts = true }: TicketColumnsOptions): Column<RepairTicket>[] {
  const perView = viewColumns(view);
  const columns: (Column<RepairTicket> | false)[] = [
    { id: 'truck', header: 'Truck', mobile: 'title', cell: (t) => <TruckCell ticket={t} />, mobileCell: (t) => <TruckName ticket={t} /> },
    { id: 'issue', header: 'Issue', mobile: 'subtitle', cell: (t) => <IssueCell ticket={t} />, className: 'w-full' },
    {
      id: 'priority',
      header: 'Priority',
      sortable: true,
      cell: (t) => (t.priority ? <PriorityBadge priority={t.priority} /> : DASH),
      mobileCell: (t) => (t.priority ? <PriorityBadge priority={t.priority} /> : null),
    },
    {
      id: 'status',
      header: 'Status',
      mobile: 'badge',
      cell: (t) => (
        <span className="flex flex-wrap items-center gap-1">
          <StatusBadge status={t.status} />
          <MechanicProblemBadge ticket={t} />
        </span>
      ),
      mobileCell: (t) => <StatusBadge status={t.status} />,
    },
    seesAll && {
      id: 'mechanic',
      header: 'Mechanic',
      cell: (t) => <MechanicCell ticket={t} />,
      mobileCell: (t) => (t.mechanics?.length ? <MechanicCell ticket={t} /> : 'Unassigned'),
    },
    ...perView.extra.filter((id) => id !== 'quote' || seesCosts).map((id) => viewColumn(id, now)),
    perView.due && {
      id: 'due',
      header: 'Due',
      sortable: true,
      cell: (t) => <DueCell ticket={t} now={now} />,
      mobileCell: (t) => (dueLabel(t, now) ? <DueCell ticket={t} now={now} /> : null),
    },
    {
      id: 'opened',
      header: 'In for',
      sortable: true,
      cell: (t) => <InForCell ticket={t} now={now} />,
      mobileCell: (t) => (inForLabel(t, now) ? <InForCell ticket={t} now={now} prefix="In for " /> : null),
      className: 'whitespace-nowrap',
    },
    showGarage && { id: 'garage', header: 'Garage', cell: (t) => t.garageLocation ?? DASH, mobileCell: (t) => t.garageLocation ?? null },
    // design.md "List rows": on phones the ID comes last
    { id: 'id', header: 'Ticket ID', mobile: 'meta', desktop: 'hidden', cell: (t) => <TicketId ticket={t} /> },
  ];
  return columns.filter((column): column is Column<RepairTicket> => column !== false);
}
