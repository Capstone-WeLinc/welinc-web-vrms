import type { ReactNode, Ref } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useMediaQuery } from '../../../hooks/useMediaQuery';

// Spec 0045: the panel beside the table. From 1100px it docks; narrower it covers the table as a
// sheet from the right, and on a phone it fills the screen.

export interface PanelNav {
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
}

interface PanelShellProps extends PanelNav {
  title: string;
  /** Starts the scroll afresh when it changes. */
  rowKey: string;
  headingRef: Ref<HTMLHeadingElement>;
  footer?: ReactNode;
  children: ReactNode;
}

export function PanelShell({ title, rowKey, headingRef, footer, children, onPrevious, onNext, onClose }: PanelShellProps) {
  const covers = useMediaQuery('(max-width: 1099px)');
  const body = (
    <>
      <div className="flex shrink-0 items-center gap-0.5 border-b py-3 pr-3 pl-5">
        <h2 ref={headingRef} tabIndex={-1} className="min-w-0 flex-1 text-heading text-foreground outline-none">
          {title}
        </h2>
        <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Previous change" disabled={!onPrevious} onClick={onPrevious}>
          <ChevronUp aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Next change" disabled={!onNext} onClick={onNext}>
          <ChevronDown aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Close" onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </div>
      <div key={rowKey} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {children}
      </div>
      {footer && <div className="flex shrink-0 flex-wrap items-center gap-2 border-t px-5 py-3 max-md:*:min-h-11">{footer}</div>}
    </>
  );
  if (!covers) {
    return (
      <aside aria-label="Details" className="flex min-h-0 w-96 shrink-0 flex-col overflow-hidden rounded-xl border bg-card wide:w-106">
        {body}
      </aside>
    );
  }
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        showCloseButton={false}
        className="w-full gap-0 max-md:rounded-none sm:max-w-none md:max-w-md"
        // The page moves focus to the heading and back to the row
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <SheetTitle className="sr-only">{title}</SheetTitle>
        <SheetDescription className="sr-only">Details of the chosen row</SheetDescription>
        {body}
      </SheetContent>
    </Sheet>
  );
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-foreground">{children}</dd>
    </>
  );
}
