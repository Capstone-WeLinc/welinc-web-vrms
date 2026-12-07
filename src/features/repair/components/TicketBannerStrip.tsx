import { useId, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TicketBannerStripProps {
  /** Single-line summary shown in the compact strip; truncates with an ellipsis when long. */
  summary: ReactNode;
  /** Action buttons placed to the right of the Details toggle. */
  actions?: ReactNode;
  /** Extra details revealed inside the same banner when Details is open. */
  details: ReactNode;
}

/**
 * Compact desktop (`lg+`) info banner strip for the ticket detail page: at most 48px tall while closed,
 * with a Details/Hide toggle that opens the rest inside the same box.
 */
export function TicketBannerStrip({ summary, actions, details }: TicketBannerStripProps) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  return (
    <div className="hidden rounded-lg border border-primary/20 bg-primary/5 text-body text-foreground lg:block">
      <div className="flex items-center gap-2 px-3 py-1">
        <Info aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 truncate">{summary}</p>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="px-1 font-medium"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? 'Hide' : 'Details'}
          </Button>
          {actions}
        </div>
      </div>
      <div id={detailsId} hidden={!open} className="border-t border-primary/15 px-3 py-2.5 pl-9 break-words">
        {details}
      </div>
    </div>
  );
}
