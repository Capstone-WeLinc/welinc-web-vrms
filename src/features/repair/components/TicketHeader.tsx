import { useState, type ReactNode } from 'react';
import { Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Callout } from '../../../components/shared/Callout';
import { FromVmmsChip, RecurringIssueChip } from '../../../components/shared/FromVmmsChip';
import { PlateText } from '../../../components/shared/PlateText';
import type { RepairTicket } from '../../../types';
import { formatPeso } from '../../../lib/utils/format';
import { AboutPage } from '../../help/AboutPage';
import { VmmsInspectionDialog } from './VmmsInspectionDialog';

/**
 * Boards TICKET-R5 and R6 (spec 0024, AC-11, amended by spec 0039 AC-31): the plate leads, then the model, with the
 * priority beside them; the ticket's own links and buttons sit on the right of the same row (`actions`). The ticket
 * ID lives in the breadcrumb, so a line under the title appears only for the VMMS, repeat and shop chips.
 */
export function TicketHeader({ ticket, badge, actions }: { ticket: RepairTicket; badge?: ReactNode; actions?: ReactNode }) {
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const hasChips = !!(ticket.fromVmmsWorkOrder || ticket.fromVmmsSource || ticket.isRepeatRepair || ticket.outsideShopName);
  return (
    <header className="mb-4 flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-1">
          <h1 className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-foreground">
            <PlateText plate={ticket.vehiclePlate} className="text-title" />
            {ticket.vehicleModel && <span className="text-title font-medium text-muted-strong">{ticket.vehicleModel}</span>}
            {badge}
          </h1>
          {/* Spec 0054, AC-8 */}
          <AboutPage id="ticket" />
        </div>
        {actions && <div className="flex flex-wrap items-center gap-x-5 gap-y-2">{actions}</div>}
      </div>
      {hasChips && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-muted-strong">
          {/* Spec 0029, AC-12 */}
          {(ticket.fromVmmsWorkOrder || ticket.fromVmmsSource) && (
            <FromVmmsChip workOrderNumber={ticket.fromVmmsWorkOrder} source={ticket.fromVmmsSource} onOpen={() => setInspectionOpen(true)} />
          )}
          {/* Spec 0029 (child 0005), AC-29 */}
          {ticket.isRepeatRepair && <RecurringIssueChip />}
          {/* Spec 0029, AC-36 */}
          {ticket.outsideShopName && (
            <span className="inline-flex items-center gap-1 text-muted-strong">
              <Store aria-hidden="true" className="size-4" />
              At {ticket.outsideShopName}
            </span>
          )}
        </p>
      )}
      {/* Spec 0052, AC-26 */}
      {inspectionOpen && <VmmsInspectionDialog ticketId={ticket.id} onClose={() => setInspectionOpen(false)} />}
      {/* Spec 0029 (child 0005), AC-28: a beyond repair close and VMMS's answer */}
      {ticket.retirement && <RetirementCallout ticket={ticket} />}
      {ticket.previousTicket && (
        <p className="text-body text-muted-foreground">
          Opened after VMMMS declined retiring the truck. Follows{' '}
          <TicketLinkText link={ticket.previousTicket} />.
        </p>
      )}
      {/* Spec 0029, AC-35: worked out by the server on every read, so it clears on the next sync */}
      {ticket.truckRemoved && (
        <Callout tone="warning" title="Truck removed in VMMMS" className="mt-2">
          VMMMS no longer lists this truck, so it can’t take repair updates for it. Cancel this ticket, or ask VMMMS Operations to add the
          truck back.
        </Callout>
      )}
    </header>
  );
}

function TicketLinkText({ link }: { link: { id: string; repairNumber: string } }) {
  return (
    <Link to={`/repairs/${link.id}`} translate="no" className="font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline">
      {link.repairNumber}
    </Link>
  );
}

/** Spec 0029 (child 0005), AC-28: what VMMS made of the beyond repair close. */
function RetirementCallout({ ticket }: { ticket: RepairTicket }) {
  const retirement = ticket.retirement!;
  const costNote =
    retirement.estimatedRepairCost !== null ? ` Estimated repair cost ${formatPeso(retirement.estimatedRepairCost)}.` : '';
  if (retirement.status === 'WAITING') {
    return (
      <Callout tone="info" title="Waiting on VMMMS to retire the truck" className="mt-2">
        Closed as beyond repair: “{retirement.reason}”.{costNote} The truck stays Under repair in VMMMS, and VRMS takes no new ticket for
        it until VMMMS answers.
      </Callout>
    );
  }
  if (retirement.status === 'APPROVED') {
    return (
      <Callout tone="info" title="VMMMS retired the truck" className="mt-2">
        Closed as beyond repair: “{retirement.reason}”.{costNote}
      </Callout>
    );
  }
  if (retirement.status === 'CANCELLED') {
    return (
      <Callout tone="warning" title="Retirement request cancelled" className="mt-2">
        Closed as beyond repair: “{retirement.reason}”.{costNote} The request was dismissed: “{retirement.decisionReason}”. The truck can take
        new tickets again.
      </Callout>
    );
  }
  return (
    <Callout tone="warning" title="VMMMS declined retiring the truck" className="mt-2">
      <span className="flex flex-col gap-1">
        <span>“{retirement.decisionReason}”</span>
        {ticket.followUpTicket && (
          <span>
            The repair continues on <TicketLinkText link={ticket.followUpTicket} />.
          </span>
        )}
      </span>
    </Callout>
  );
}
