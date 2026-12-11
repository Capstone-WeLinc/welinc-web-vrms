import type { ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface StepHeaderProps {
  /** The back link's words: the person (or lead) the step returns to. */
  backTo: string;
  onBack: () => void;
  Title: React.ElementType;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  /** While Reassign all saves, back and close wait (AC-19). */
  locked?: boolean;
}

/** Spec 0050, AC-16 and AC-21: a step inside the same dialog, with a back link "‹ person name". */
export function StepHeader({ backTo, onBack, Title, title, subtitle, onClose, locked = false }: StepHeaderProps) {
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={onBack}
        disabled={locked}
        className="-ml-1 inline-flex max-w-full items-center gap-0.5 self-start rounded-sm px-1 text-small font-semibold text-muted-strong outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 max-md:min-h-11"
      >
        <ChevronLeft aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">{backTo}</span>
      </button>
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Title className="truncate text-heading text-foreground">{title}</Title>
          {subtitle && <p className="text-small text-muted-foreground">{subtitle}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Close" disabled={locked} onClick={onClose} className="-mt-1 -mr-2 shrink-0">
          <X aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
