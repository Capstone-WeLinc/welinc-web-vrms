import { Check, ChevronDown, Minus } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The look of a toolbar button that opens a menu: filled in once its filter is in use. */
export function FilterButton({ active, className, children, ...props }: ComponentProps<'button'> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-border bg-card pr-2.5 pl-3 text-body font-medium whitespace-nowrap text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-expanded:border-primary [&_svg]:size-4 [&_svg]:shrink-0',
        active && 'bg-info-bg font-semibold text-primary',
        className,
      )}
      {...props}
    >
      {children}
      <ChevronDown aria-hidden="true" />
    </button>
  );
}

/** Each menu's own state without the filter choices: loading, or failed with Try again. */
export function ChoicesFailed({ onRetry }: { onRetry?: () => void }) {
  if (!onRetry) return <p className="p-3 text-body text-muted-foreground">Loading…</p>;
  return (
    <div role="alert" className="flex flex-col items-start gap-2 p-3 text-body">
      <p className="text-foreground">The choices didn’t load.</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}

/** A tick box drawn inside a menu item; the item itself carries the checked state. */
export function CheckMark({ state }: { state: 'all' | 'some' | 'none' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-4.5 shrink-0 items-center justify-center rounded-sm border border-input bg-card',
        state !== 'none' && 'border-primary bg-primary text-primary-foreground',
      )}
    >
      {state === 'all' && <Check className="size-3.5 text-primary-foreground!" strokeWidth={3} />}
      {state === 'some' && <Minus className="size-3.5 text-primary-foreground!" strokeWidth={3} />}
    </span>
  );
}
