import { Fragment } from 'react';
import { BadgePill } from '../../../components/shared/BadgePill';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { cn } from '../../../lib/utils';
import type { AuditSummary, AuditValue } from '../../../lib/api/auditApi';
import { valueString } from '../lib/auditWords';

// Spec 0045: one change value as the table and the panel show it. Money, codes, plates and words
// share one baseline (AC-27's rule on the cell is `items-baseline`, never `align-middle`).

export function ValueText({ value, quiet }: { value: AuditValue; quiet?: boolean }) {
  if (value.kind === 'status' && !quiet) return <StatusBadge status={value.value} />;
  return (
    <span
      className={cn(
        (value.kind === 'money' || value.kind === 'code') && 'font-mono font-semibold',
        quiet ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      {valueString(value)}
    </span>
  );
}

/** "Parts cost ₱3,450.00 to ₱4,850.00 +1 more", for the What changed cell and On this ticket. */
export function SummaryText({ summary, className }: { summary: AuditSummary; className?: string }) {
  const { lead, tone, before, after, more } = summary;
  return (
    <span className={cn('inline-flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-1', className)}>
      {tone === 'flag' ? (
        <BadgePill className="shrink-0 bg-error-bg text-destructive">{lead}</BadgePill>
      ) : (
        <span className={cn('shrink-0', tone === 'quiet' ? 'text-muted-foreground' : 'font-medium text-foreground')}>{lead}</span>
      )}
      {after && (
        <Fragment>
          {before && (
            <Fragment>
              {/* A value never breaks inside: the line wraps between values */}
              <span className="min-w-0 truncate">
                <ValueText value={before} quiet />
              </span>
              <span className="text-muted-foreground">to</span>
            </Fragment>
          )}
          <span className="min-w-0 truncate">
            <ValueText value={after} />
          </span>
        </Fragment>
      )}
      {more > 0 && <span className="shrink-0 text-muted-foreground">+{more} more</span>}
    </span>
  );
}
