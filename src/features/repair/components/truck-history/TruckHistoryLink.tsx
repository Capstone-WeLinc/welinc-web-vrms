import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { HistoryView } from '../../../../lib/api/timelineApi';
import { TruckHistoryDialog } from './TruckHistoryDialog';

interface TruckHistoryLinkProps {
  vehicleId: string;
  plate: string;
  initialView?: HistoryView;
  currentTicketId?: string;
  className?: string;
  /** The link text; the plate when absent. */
  children?: ReactNode;
}

/**
 * Spec 0036, AC-8: a plate that opens the truck history. It stops its click and keys from reaching a
 * clickable row around it (the History table), so opening the history never opens the ticket too.
 */
export function TruckHistoryLink({ vehicleId, plate, initialView, currentTicketId, className, children }: TruckHistoryLinkProps) {
  const [open, setOpen] = useState(false);
  // A fresh dialog per opening, so it starts on its first page and its starting view
  const [opening, setOpening] = useState(0);
  const stop = (event: MouseEvent | KeyboardEvent) => event.stopPropagation();
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          stop(event);
          setOpening((n) => n + 1);
          setOpen(true);
        }}
        onKeyDown={stop}
        title={`History of ${plate}`}
        className={cn(
          'rounded-sm font-medium whitespace-nowrap text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
          className,
        )}
      >
        {children ?? plate}
      </button>
      {opening > 0 && (
        // React events bubble out of the dialog's portal through this tree, so stop them here too
        <span className="contents" onClick={stop} onKeyDown={stop}>
          <TruckHistoryDialog
            key={opening}
            vehicleId={vehicleId}
            plate={plate}
            open={open}
            onOpenChange={setOpen}
            initialView={initialView}
            currentTicketId={currentTicketId}
          />
        </span>
      )}
    </>
  );
}
