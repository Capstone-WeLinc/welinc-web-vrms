import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '../../components/shared/ResponsiveDialog';
import { getRepairs } from '../../lib/api/repairApi';
import { cn } from '@/lib/utils';
import { useHelp } from './helpContext';
import type { HelpStep } from './helpContent';

/**
 * Spec 0054, AC-2 to AC-7: Getting started. One intro line, up to four places to start as divider
 * rows that tick once visited, and Got it. × and Escape close it for this tab session only.
 */
export function GettingStartedDialog({ inRoster }: { inRoster: boolean }) {
  const help = useHelp();
  const open = help?.welcomeOpen ?? false;
  const wantsTicket = open && inRoster && !!help?.steps.some((s) => s.id === 'ticket');

  // Work a ticket opens the first ticket in My repairs, else the list (Feature design, Steps)
  const [firstTicket, setFirstTicket] = useState<string | null>(null);
  useEffect(() => {
    if (!wantsTicket) return;
    let cancelled = false;
    getRepairs({ view: 'mine', limit: 1 }, { quiet: true })
      .then(({ data }) => {
        if (!cancelled) setFirstTicket(data[0]?.id ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [wantsTicket]);

  if (!help) return null;
  const { steps, progress, intro, closeWelcome, dismissWelcome } = help;
  const done = steps.filter((s) => progress.stepsDone.includes(s.id)).length;
  const hrefOf = (step: HelpStep) => (step.id === 'ticket' && firstTicket ? `/repairs/${firstTicket}` : step.to);

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeWelcome();
      }}
      title="Getting started"
      description={intro}
      footer={<Button onClick={dismissWelcome}>Got it</Button>}
    >
      <ul className="divide-y divide-divider">
        {steps.map((step) => {
          const isDone = progress.stepsDone.includes(step.id);
          return (
            <li key={step.id} className="flex items-center gap-3 py-3">
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full',
                  isDone ? 'bg-primary text-primary-foreground' : 'border-2 border-border',
                )}
              >
                {isDone && <Check className="size-3" strokeWidth={3} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-body font-medium text-foreground">
                  {step.title}
                  {isDone && <span className="sr-only"> (done)</span>}
                </p>
                <p className="text-small text-muted-foreground">{step.line}</p>
              </div>
              <Button asChild variant="link" className="shrink-0 px-0">
                <Link to={hrefOf(step)} onClick={closeWelcome} aria-label={`Open ${step.title}`}>
                  Open
                </Link>
              </Button>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-small text-muted-foreground tabular-nums">
        {done} of {steps.length} done
      </p>
    </ResponsiveDialog>
  );
}
