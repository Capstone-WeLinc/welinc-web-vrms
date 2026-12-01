import { Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Callout } from '../../../components/shared/Callout';
import { FromVmmsChip, RecurringIssueChip } from '../../../components/shared/FromVmmsChip';
import { PlateChip } from '../../../components/shared/PlateChip';
import type { RepairTicket } from '../../../types';
import { formatPeso } from '../../../lib/utils/format';
import { issueDisplayText, stripSystem } from '../lib/issueRow';

/**
 * Spec 0024, AC-11 (`docs/context/vrms/design.md`, Naming a ticket): the plate leads, then the model,
 * then the main issue; the ticket ID sits alone below, never breaking. The garage is in Details (Record).
 */
export function TicketHeader({ ticket, onPickShop }: { ticket: RepairTicket; onPickShop?: () => void }) {
  const first = ticket.issues?.[0];
  return (
    <header className="mb-4 flex flex-col gap-1.5 border-b border-border pb-4 md:mb-6">
      <h1 className="flex min-w-0 flex-col gap-1.5 text-foreground">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <PlateChip plate={ticket.vehiclePlate} />
          {ticket.vehicleModel && <span className="text-body font-medium text-muted-strong">{ticket.vehicleModel}</span>}
        </span>
        {first && <span className="line-clamp-1 text-heading font-semibold break-words md:text-title">{issueDisplayText(stripSystem(first.description))}</span>}
      </h1>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-muted-foreground tabular-nums">
        <span className="whitespace-nowrap">{ticket.repairNumber}</span>
        {/* Spec 0029, AC-12 */}
        {(ticket.fromVmmsWorkOrder || ticket.fromVmmsSource) && (
          <FromVmmsChip workOrderNumber={ticket.fromVmmsWorkOrder} source={ticket.fromVmmsSource} />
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
      {ticket.needsOutsideShop && (
        <Callout tone="warning" title="Pick the outside shop" className="mt-2">
          <span className="flex flex-col items-start gap-2">
            This ticket went to an outside shop before VRMS kept which one. VMMS needs the shop for the truck’s repair.
            {onPickShop && (
              <Button variant="outline" size="sm" onClick={onPickShop}>
                Pick the shop
              </Button>
            )}
          </span>
        </Callout>
      )}
      {/* Spec 0029 (child 0005), AC-28: a beyond repair close and VMMS's answer */}
      {ticket.retirement && <RetirementCallout ticket={ticket} />}
      {ticket.previousTicket && (
        <p className="text-body text-muted-foreground">
          Opened after VMMS declined retiring the truck. Follows{' '}
          <TicketLinkText link={ticket.previousTicket} />.
        </p>
      )}
      {/* Spec 0029, AC-35: worked out by the server on every read, so it clears on the next sync */}
      {ticket.truckRemoved && (
        <Callout tone="warning" title="Truck removed in VMMS" className="mt-2">
          VMMS no longer lists this truck, so it can’t take repair updates for it. Cancel this ticket, or ask VMMS Operations to add the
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
      <Callout tone="info" title="Waiting on VMMS to retire the truck" className="mt-2">
        Closed as beyond repair: “{retirement.reason}”.{costNote} The truck stays Under repair in VMMS, and VRMS takes no new ticket for
        it until VMMS answers.
      </Callout>
    );
  }
  if (retirement.status === 'APPROVED') {
    return (
      <Callout tone="info" title="VMMS retired the truck" className="mt-2">
        Closed as beyond repair: “{retirement.reason}”.{costNote}
      </Callout>
    );
  }
  return (
    <Callout tone="warning" title="VMMS declined retiring the truck" className="mt-2">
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
