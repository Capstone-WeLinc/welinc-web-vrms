import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface SettingsCardProps {
  title: string;
  /** One line on what the card holds. */
  help?: ReactNode;
  /** The anchor behind its jump link. */
  id?: string;
  /** One button or link beside the title. */
  action?: ReactNode;
  /** More under the help line, such as the "module is off" note. */
  note?: ReactNode;
  /** Edge to edge: rows bring their own padding and the divider above them. */
  children: ReactNode;
}

/** A titled card on the Settings pages: its name, one line of help, then its rows. */
export function SettingsCard({ title, help, id, action, note, children }: SettingsCardProps) {
  const headingId = useId();
  return (
    <Card id={id} role="region" aria-labelledby={headingId} className="@container scroll-mt-20 gap-0 overflow-hidden py-0 md:gap-0 md:py-0">
      <div className="px-4 pt-3.5 pb-2.5 md:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h3 id={headingId} tabIndex={-1} data-anchor-focus className="text-group text-foreground outline-none">
              {title}
            </h3>
            {help && <p className="mt-0.5 text-small text-pretty text-muted-foreground">{help}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
        {note}
      </div>
      {children}
    </Card>
  );
}

/** A small button that opens and closes something, with its chevron. */
export function ExpandButton({ open, onToggle, controls, children, className }: { open: boolean; onToggle: () => void; controls?: string; children: ReactNode; className?: string }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
      className={cn('h-11 gap-1 px-2.5 text-caption md:h-7', className)}
    >
      {children}
      <ChevronDown aria-hidden="true" className={cn('size-3.5 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
    </Button>
  );
}
