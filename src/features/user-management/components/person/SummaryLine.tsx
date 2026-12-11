import { Fragment } from 'react';
import { cn } from '@/lib/utils';
import type { Fact } from '../../lib/summaryFacts';

/** Spec 0050, AC-13: one row of facts separated by small dots, on a quiet band. */
export function SummaryLine({ facts }: { facts: Fact[] }) {
  if (facts.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-muted px-4 py-2.5 text-body text-muted-strong">
      {facts.map((fact, i) => (
        <Fragment key={fact.key}>
          {i > 0 && (
            <span aria-hidden="true" className="text-muted-foreground">
              ·
            </span>
          )}
          <span>
            {fact.parts.map((part, j) => (
              <span
                key={j}
                className={cn('tabular-nums', part.strong && 'font-semibold text-foreground', part.danger && 'text-destructive')}
              >
                {part.text}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </p>
  );
}
