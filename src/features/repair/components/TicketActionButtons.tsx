import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TicketActions } from '../lib/nextAction';

interface TicketActionButtonsProps {
  actions: TicketActions;
  onPrimary: () => void;
  onSecondary: () => void;
  /** `equal` stretches both buttons (the review panel); `inline` keeps their own width (title bar, clock bar). */
  layout?: 'inline' | 'equal';
  className?: string;
}

/**
 * The ticket's forward move and Return to mechanic, from the moves the server sent (spec 0014, AC-15).
 * The page puts it where the viewer's job is: the title bar, the mechanic's clock bar or the review panel.
 * Below 1024px the fixed bottom bar still holds these buttons.
 */
export function TicketActionButtons({ actions, onPrimary, onSecondary, layout = 'inline', className }: TicketActionButtonsProps) {
  const { primary, secondary, blocked } = actions;
  if (!primary && !secondary) return null;
  const grow = layout === 'equal' ? 'flex-1' : '';
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {/* DOM order is reading order: the forward move first, Return to mechanic after it */}
      {primary && (
        <Button
          className={cn('min-w-0', grow, layout === 'inline' && 'order-2')}
          onClick={onPrimary}
          disabled={!!blocked}
          aria-describedby={blocked ? 'primary-blocked' : undefined}
        >
          {primary.kind === 'move' ? primary.move.label : primary.label}
        </Button>
      )}
      {secondary && (
        <Button variant="outline" className={cn('min-w-0', grow, layout === 'inline' && 'order-1')} onClick={onSecondary}>
          {secondary.label}
        </Button>
      )}
    </div>
  );
}
