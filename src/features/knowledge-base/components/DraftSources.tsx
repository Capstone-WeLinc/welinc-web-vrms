import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { getDraftSources } from '../../../lib/api/aiApi';
import { useLoad } from '../hooks/useLoad';

/**
 * The repairs behind each step of an AI draft, as last saved (spec 0042, AC-20). Nothing shows for a
 * guide that was not drafted with AI, or when the read fails.
 */
export function DraftSources({ entryId }: { entryId: string }) {
  const { data } = useLoad(entryId, getDraftSources, '');
  if (!data) return null;
  return (
    <Card className="gap-3 p-4 md:p-5">
      <div>
        <h2 className="text-group font-semibold text-foreground">Drafted with AI</h2>
        <p className="text-caption text-muted-foreground tabular-nums">
          From {data.usedIssueIds.length} of {data.totalWithNotes} {data.totalWithNotes === 1 ? 'issue' : 'issues'} with a fix note. Check every step.
        </p>
      </div>
      <ol className="flex flex-col divide-y divide-divider">
        {data.steps.map((step) => (
          <li key={step.position} className="flex flex-col gap-1 py-2">
            <span className="text-body break-words text-foreground">
              {step.position}. {step.text}
            </span>
            <span className="flex flex-wrap gap-x-3">
              {step.sources.map((s) => (
                <Link key={s.issueId} to={`/repairs/${s.ticketId}`} title={s.issueText} className="rounded-md font-mono text-caption font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                  {s.repairNumber}
                </Link>
              ))}
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
