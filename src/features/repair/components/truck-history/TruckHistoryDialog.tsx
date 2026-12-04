import { useState, type RefObject } from 'react';
import { ArrowRight, History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { BadgePill } from '../../../../components/shared/BadgePill';
import { EmptyState } from '../../../../components/shared/EmptyState';
import { ErrorState } from '../../../../components/shared/ErrorState';
import { RecurringIssueChip } from '../../../../components/shared/FromVmmsChip';
import { ResponsiveDialog } from '../../../../components/shared/ResponsiveDialog';
import { StatusBadge } from '../../../../components/shared/StatusBadge';
import { stripSystem } from '../../lib/issueRow';
import type { HistoryChange, HistoryTicket, HistoryView } from '../../../../lib/api/timelineApi';
import { useCan } from '../../../../lib/permissions/usePermissions';
import { formatDateTime, formatPeso, formatShortDate } from '../../../../lib/utils/format';
import { describeChange } from '../../../settings/lib/vehicleChanges';
import { TicketTimeline } from '../timeline/TicketTimeline';
import { useTruckHistory } from './useTruckHistory';

interface TruckHistoryDialogProps {
  vehicleId: string;
  plate: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** AC-10: Everything from Settings, Vehicles; Repairs only elsewhere. */
  initialView?: HistoryView;
  /** AC-8: the ticket the dialog was opened from, marked "This ticket". */
  currentTicketId?: string;
  finalFocusRef?: RefObject<HTMLElement | null>;
}

function TicketEntry({ ticket, current }: { ticket: HistoryTicket; current: boolean }) {
  const [showTimeline, setShowTimeline] = useState(false);
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold whitespace-nowrap text-foreground">{ticket.repairNumber}</span>
        <StatusBadge status={ticket.status} />
        {current && <BadgePill className="bg-primary/10 text-primary">This ticket</BadgePill>}
        {ticket.isRepeatRepair && <RecurringIssueChip />}
      </div>
      <p className="text-caption text-muted-foreground">
        Opened <time dateTime={ticket.createdAt}>{formatShortDate(ticket.createdAt)}</time>
        {ticket.closedAt && (
          <>
            , closed <time dateTime={ticket.closedAt}>{formatShortDate(ticket.closedAt)}</time>
          </>
        )}
        , {ticket.garageName}
      </p>
      {ticket.issues.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-body">
          {ticket.issues.map((issue, i) => (
            <li key={i} className="flex flex-col gap-0.5">
              <span className="break-words text-foreground">
                {stripSystem(issue.description)}
              </span>
              {issue.categoryName && <span className="text-caption text-muted-foreground">{issue.categoryName}</span>}
              {issue.resolutionNote && (
                <span className="break-words text-muted-strong">
                  <span className="font-medium">What fixed it:</span> {issue.resolutionNote}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {(ticket.mechanicNames || ticket.totalCost != null) && (
        <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-caption text-muted-foreground">
          {ticket.mechanicNames && <span>Mechanics: {ticket.mechanicNames.length > 0 ? ticket.mechanicNames.join(', ') : 'none'}</span>}
          {ticket.totalCost != null && <span className="tabular-nums">Total {formatPeso(ticket.totalCost)}</span>}
        </p>
      )}
      {ticket.canOpen && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" aria-expanded={showTimeline} onClick={() => setShowTimeline((v) => !v)}>
            {showTimeline ? 'Hide timeline' : 'Show timeline'}
          </Button>
          {!current && (
            <Button asChild variant="ghost" size="sm">
              <Link to={`/repairs/${ticket.id}`}>Open ticket</Link>
            </Button>
          )}
        </div>
      )}
      {showTimeline && (
        <div className="mt-1 rounded-md border border-border p-3">
          <TicketTimeline ticketId={ticket.id} variant="inline" />
        </div>
      )}
    </li>
  );
}

function ChangeEntry({ change }: { change: HistoryChange }) {
  const entry = describeChange(change);
  const { detail } = entry;
  return (
    <li className="flex flex-col gap-0.5 py-4 text-body first:pt-0 last:pb-0">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="text-foreground">{entry.what}:</span>
        <span className="flex flex-wrap items-center gap-1 text-foreground">
          <span className="text-muted-foreground">{entry.before}</span>
          <ArrowRight role="img" aria-label="changed to" className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="font-medium">{entry.after}</span>
        </span>
      </span>
      <span className="text-caption wrap-break-word text-muted-foreground">
        {entry.who}, <time dateTime={change.createdAt}>{formatDateTime(change.createdAt)}</time>
      </span>
      {detail?.kind === 'reason' && (
        <span className="max-w-full text-caption wrap-anywhere whitespace-pre-line text-muted-strong">
          <span className="font-medium">Reason:</span> {detail.text}
        </span>
      )}
    </li>
  );
}

/**
 * Spec 0036, AC-8 to AC-12 and AC-15: one truck's history, newest first. Full readers get names,
 * costs (with ticket.costs.view) and the Repairs only or Everything switch; a mechanic gets the
 * summaries the server sends. Self contained, so the redesign can move it.
 */
export function TruckHistoryDialog({ vehicleId, plate, open, onOpenChange, initialView = 'repairs', currentTicketId, finalFocusRef }: TruckHistoryDialogProps) {
  const fullReader = useCan('ticket.view_all', 'vehicle.manage');
  const [view, setView] = useState<HistoryView>(fullReader ? initialView : 'repairs');
  const { state, retry, loadMore } = useTruckHistory(vehicleId, view, open);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`History of ${plate}`}
      description={view === 'all' ? 'Every repair and availability change, newest first.' : 'Every repair, newest first.'}
      finalFocusRef={finalFocusRef}
      footer={
        <Button type="button" variant="outline" size="touch" className="md:h-10 md:text-body" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        {fullReader && (
          <SegmentedControl aria-label="What to show" className="self-start" value={view} onValueChange={(next) => setView(next as HistoryView)}>
            <SegmentedControlItem value="repairs">Repairs only</SegmentedControlItem>
            <SegmentedControlItem value="all">Everything</SegmentedControlItem>
          </SegmentedControl>
        )}
        {state.status === 'loading' && (
          <div className="flex flex-col gap-4" role="status" aria-busy="true">
            <span className="sr-only">Loading history</span>
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        )}
        {state.status === 'error' && <ErrorState kind="tile" subject="history" message="The truck history didn’t load." onRetry={retry} />}
        {state.status === 'ready' && state.items.length === 0 && (
          <EmptyState title={view === 'all' ? 'No repairs or changes recorded for this truck' : 'No repairs recorded for this truck'} icon={History} />
        )}
        {state.status === 'ready' && state.items.length > 0 && (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col divide-y divide-border">
              {state.items.map((item) =>
                item.kind === 'ticket' ? (
                  <TicketEntry key={`t-${item.ticket.id}`} ticket={item.ticket} current={item.ticket.id === currentTicketId} />
                ) : (
                  <ChangeEntry key={`c-${item.change.id}`} change={item.change} />
                ),
              )}
            </ul>
            {state.more === 'error' && (
              <p role="alert" className="text-body text-destructive">
                Older entries didn’t load.
              </p>
            )}
            {state.nextCursor && (
              <Button type="button" variant="outline" className="self-start" loading={state.more === 'loading'} onClick={loadMore}>
                {state.more === 'error' ? 'Try again' : 'Load more'}
              </Button>
            )}
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}
