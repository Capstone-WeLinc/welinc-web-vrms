import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { RepairTicket } from '../../../types';
import { formatPeso } from '../../../lib/utils/format';
import { formatHours } from '../../../lib/utils/format';
import { formatLogged } from '../lib/timeLog';
import { hasCosts } from '../lib/nextAction';

/**
 * Board TICKET-R5-Current-Better-S2: costs as one line, the total with Breakdown. Breakdown opens the full costs
 * card (parts, labour, Edit costs) in a dialog. Never rendered without `ticket.costs.view` (spec 0039, AC-31).
 */
export function CostsSummaryCard({ ticket, onOpen }: { ticket: RepairTicket; onOpen: () => void }) {
  const total = ticket.totalCost ?? null;
  const typed = (ticket.issues ?? []).reduce((sum, issue) => sum + (issue.hoursSpent ?? 0), 0);
  const logged = ticket.timeLog?.totals.allSeconds;
  return (
    <Card role="region" aria-label="Costs" className="gap-1 p-4 md:gap-1 md:p-5">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-group font-semibold text-foreground">Costs</h2>
        <span className="flex items-baseline gap-3">
          {total != null && hasCosts(ticket) ? (
            <span className="font-mono text-heading font-semibold tabular-nums text-foreground">{formatPeso(total)}</span>
          ) : (
            <span className="text-body text-muted-strong">None yet</span>
          )}
          <Button type="button" variant="link" size="sm" className="h-auto p-0" onClick={onOpen}>
            Breakdown
          </Button>
        </span>
      </div>
      {logged != null && (
        <p className="text-caption text-muted-strong">
          {typed > 0 ? `Typed ${formatHours(typed)}. ` : ''}Logged {formatLogged(logged)}.
        </p>
      )}
    </Card>
  );
}
