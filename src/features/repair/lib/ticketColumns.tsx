import type { Column } from '../../../components/shared/data-table/types';
import { MechanicProblemBadge } from '../../../components/shared/MechanicProblemBadge';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import type { RepairTicket } from '../../../types';
import {
  BackByCell,
  DueCell,
  HoldReasonCell,
  IssueCell,
  MechanicNameCell,
  PriorityCell,
  QuoteCell,
  SentByCell,
  ShopCell,
  TruckCell,
  WaitingSinceCell,
} from '../components/list/TicketCells';
import type { RepairView } from './repairViews';
import { viewColumns, type ViewColumn } from './ticketTable';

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
      return { id, header: 'Hold reason', cell: (t) => <HoldReasonCell ticket={t} now={now} /> };
    case 'backBy':
      return { id, header: 'Back by', cell: (t) => <BackByCell ticket={t} now={now} /> };
    case 'sentBy':
      return { id, header: 'Sent by', cell: (t) => <SentByCell ticket={t} /> };
    case 'waitingSince':
      return { id, header: 'Waiting since', cell: (t) => <WaitingSinceCell ticket={t} now={now} /> };
    case 'shop':
      return { id, header: 'Shop', cell: (t) => <ShopCell ticket={t} /> };
    case 'quote':
      return { id, header: 'Quote', align: 'end', cell: (t) => <QuoteCell ticket={t} /> };
  }
}

/**
 * The ticket table's columns from 768px up, one line per ticket (list board r2, rows B, reordered
 * from Samuel's feedback, Dec 2026): Issue, Priority, Truck, Mechanic, then the view's own columns
 * and the garage, then Status and Due side by side. They depend on
 * the view and the viewer only, never on the rows, so a view's table keeps its shape. Phones show
 * `TicketCards` instead. The ticket ID and the time in are off the row: the search finds an ID, the
 * row menu copies it, and Sort has Oldest first.
 */
export function ticketColumns({ view, now, seesAll, showGarage, seesCosts = true }: TicketColumnsOptions): Column<RepairTicket>[] {
  const perView = viewColumns(view);
  const columns: (Column<RepairTicket> | false)[] = [
    // Takes the width the others leave, and cuts its text instead of pushing them
    { id: 'issue', header: 'Issue', className: 'w-full max-w-0 min-w-48', cell: (t) => <IssueCell ticket={t} /> },
    // Samuel, Dec 2026: priority reads with the issue, and status sits beside Due, never beside priority
    { id: 'priority', header: 'Priority', sortable: true, cell: (t) => <PriorityCell ticket={t} /> },
    { id: 'truck', header: 'Truck', cell: (t) => <TruckCell ticket={t} /> },
    seesAll && { id: 'mechanic', header: 'Mechanic', cell: (t) => <MechanicNameCell ticket={t} /> },
    ...perView.extra.filter((id) => id !== 'quote' || seesCosts).map((id) => viewColumn(id, now)),
    showGarage && { id: 'garage', header: 'Garage', cell: (t) => (t.garageLocation ? <span className="whitespace-nowrap">{t.garageLocation}</span> : DASH) },
    // Sign off and On hold hold one status each, so the column would repeat the view's name
    perView.status && {
      id: 'status',
      header: 'Status',
      // With no Mechanic column (a mechanic's own list) a staffing problem shows here
      cell: (t) =>
        seesAll ? (
          <StatusBadge status={t.status} />
        ) : (
          <span className="flex items-center gap-1">
            <StatusBadge status={t.status} />
            <MechanicProblemBadge ticket={t} />
          </span>
        ),
    },
    perView.due && { id: 'due', header: 'Due', sortable: true, cell: (t) => <DueCell ticket={t} now={now} /> },
  ];
  return columns.filter((column): column is Column<RepairTicket> => column !== false);
}
