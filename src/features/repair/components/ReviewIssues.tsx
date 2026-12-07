import { DetailSection } from '../../../components/shared/DetailSection';
import { formatHours } from '../../../lib/utils/format';
import type { RepairTicket } from '../../../types';
import { issueDisplayText, stripSystem } from '../lib/issueRow';
import { hasSavedResolution } from '../lib/resolutionForm';
import { checksFor, flagLabel } from '../lib/verifyChecks';
import { FixNotePick } from './FixNotePick';

/**
 * Board TICKET-R6-Verify-B: the Issues card as the verifier reads it. Every issue stays open, read only: the title,
 * the steps not ticked (from `verifyChecks`), the category and guide, then the mechanic's fix note and the AI wording
 * pick (spec 0042, AC-22). Ticking and editing happen while work is in progress, not here.
 */
export function ReviewIssues({ ticket, onRefresh }: { ticket: RepairTicket; onRefresh: () => void }) {
  const issues = ticket.issues ?? [];
  const done = issues.filter((issue) => hasSavedResolution(issue)).length;
  const picks = ticket.can.verify;
  return (
    <DetailSection title="Issues" action={<span className="text-body text-muted-strong tabular-nums">{done} of {issues.length} done</span>}>
      <ol className="flex flex-col divide-y divide-border">
        {issues.map((issue, index) => {
          const checks = checksFor(ticket.verifyChecks, issue.id);
          const entry = issue.knowledgeEntry;
          const hasNote = !!(issue.resolutionNote?.trim() || issue.followedKnownFix);
          return (
            <li key={issue.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="min-w-0 text-body font-semibold break-words text-foreground md:text-group">
                  <span aria-hidden="true" className="mr-2 font-normal text-muted-strong tabular-nums">
                    {index + 1}.
                  </span>
                  {issueDisplayText(stripSystem(issue.description))}
                </h3>
                {checks?.flags.includes('STEPS_NOT_TICKED') && (
                  <span className="shrink-0 text-body text-muted-strong tabular-nums">{flagLabel('STEPS_NOT_TICKED', checks)}</span>
                )}
              </div>
              <p className="flex flex-wrap gap-x-3 text-caption text-muted-strong">
                {issue.categoryName && <span>{issue.categoryName}</span>}
                <span>{entry ? `Guide: ${entry.name}` : 'No guide yet'}</span>
              </p>
              {hasSavedResolution(issue) && (
                <div className="flex flex-col gap-1 text-body">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="break-words whitespace-pre-line text-foreground">
                      <span className="mr-2 text-caption text-muted-strong">Fix note</span>
                      {hasNote ? (issue.resolutionNote ?? 'Followed the guide') : 'None written'}
                    </span>
                    {issue.hoursSpent != null && <span className="shrink-0 text-caption text-muted-strong tabular-nums">{formatHours(issue.hoursSpent)}</span>}
                  </p>
                  {picks && issue.fixNote?.original?.trim() && (
                    <FixNotePick ticketId={ticket.id} issueId={issue.id} note={issue.fixNote} onSaved={onRefresh} />
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </DetailSection>
  );
}
