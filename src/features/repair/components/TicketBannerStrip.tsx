import { useId, useState, type ReactNode } from 'react';
import { AlertCircle, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface TicketBannerStripProps {
  /** Single-line summary shown in the compact strip; truncates with an ellipsis when long. */
  summary: ReactNode;
  /** Action buttons placed to the right of the Details toggle. */
  actions?: ReactNode;
  /** Extra details revealed inside the same banner when Details is open. */
  details: ReactNode;
  /** Spec 0049, AC-17: `danger` for a hold past its date; `info` (the default) otherwise. */
  tone?: 'info' | 'danger';
}

const TONES = {
  info: { box: 'border-primary/20 bg-primary/5', rule: 'border-primary/15', icon: Info, accent: 'text-primary' },
  danger: { box: 'border-destructive/30 bg-destructive/10', rule: 'border-destructive/20', icon: AlertCircle, accent: 'text-destructive' },
} as const;

/**
 * Compact desktop (`lg+`) info banner strip for the ticket detail page: at most 48px tall while closed,
 * with a Details/Hide toggle that opens the rest inside the same box.
 */
export function TicketBannerStrip({ summary, actions, details, tone = 'info' }: TicketBannerStripProps) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const { box, rule, icon: Icon, accent } = TONES[tone];
  return (
    <div className={cn('hidden rounded-lg border', box, 'text-body text-foreground lg:block')}>
      <div className="flex items-center gap-2 px-3 py-1">
        <Icon aria-hidden="true" className={cn('size-4 shrink-0', accent)} />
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
      <div id={detailsId} hidden={!open} className={cn('border-t', rule, 'px-3 py-2.5 pl-9 break-words')}>
        {details}
      </div>
    </div>
  );
}
