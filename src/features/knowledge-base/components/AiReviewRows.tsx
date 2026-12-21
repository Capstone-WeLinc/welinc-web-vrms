import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AI_FLAG_REASONS, type AiDraftPayload, type AiFlagPayload } from '../../../lib/api/aiApi';
import type { ReviewRow } from '../../../lib/api/knowledgeApi';
import { formatDateTime, formatHours } from '../../../lib/utils/format';
import { withoutSystemPrefix } from '../lib/editorOrigin';

const reasonLabel = (value: string) => AI_FLAG_REASONS.find((r) => r.value === value)?.label ?? value;

function List({ title, rows }: { title: string; rows: string[] }) {
  if (rows.length === 0) return null;
  return (
    <div>
      <h3 className="text-body font-semibold text-foreground">{title}</h3>
      <ul className="list-disc pl-5 text-body break-words text-foreground">
        {rows.map((row, i) => (
          <li key={i}>{row}</li>
        ))}
      </ul>
    </div>
  );
}

/** A flagged AI answer: what was said, who flagged it and why, then Keep showing or Hide (spec 0042, AC-27). */
export function AiFlagRow({ row, busy, onReview }: { row: ReviewRow; busy: boolean; onReview: (decision: 'KEEP' | 'HIDE') => void }) {
  const p = row.payload as AiFlagPayload;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-group font-semibold break-words text-foreground">{row.title}</h2>
        <p className="text-body break-words text-foreground">{withoutSystemPrefix(p.issueText)}</p>
        {p.ticketId && p.repairNumber && (
          <Link to={`/repairs/${p.ticketId}`} className="self-start rounded-md font-mono text-caption font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            {p.repairNumber}
          </Link>
        )}
      </div>
      {p.kind === 'KNOWN_FIX' ? (
        <List title="AI notes" rows={p.notes ?? []} />
      ) : (
        p.guess && (
          <div className="flex flex-col gap-2">
            <p className="text-caption font-semibold text-muted-foreground">AI guess</p>
            <List title="Likely causes" rows={p.guess.causes} />
            <List title="Parts" rows={p.guess.parts.map((part) => part.partName)} />
            {p.guess.hours != null && <p className="text-body text-foreground tabular-nums">About {formatHours(p.guess.hours)}</p>}
            {p.guess.safetyNote && <p className="text-body break-words whitespace-pre-line text-foreground">{p.guess.safetyNote}</p>}
          </div>
        )
      )}
      <ul aria-label="Flags" className="flex flex-col divide-y divide-divider border-y border-divider">
        {p.flags.map((flag, i) => (
          <li key={i} className="flex flex-col gap-0.5 py-2">
            <span className="text-body font-semibold text-foreground">{reasonLabel(flag.reason)}</span>
            {flag.note && <span className="text-body break-words text-foreground">{flag.note}</span>}
            <span className="text-caption text-muted-foreground tabular-nums">
              {flag.userName}, {formatDateTime(flag.createdAt)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => onReview('KEEP')}>
          Keep showing
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => onReview('HIDE')}>
          Hide
        </Button>
      </div>
    </div>
  );
}

/** An AI draft nobody has published yet; it is read and finished in the guide editor (spec 0042, AC-20). */
export function AiDraftRow({ row }: { row: ReviewRow }) {
  const p = row.payload as AiDraftPayload;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-group font-semibold break-words text-foreground">{row.title}</h2>
      <p className="text-body text-foreground tabular-nums">
        Drafted with AI from {p.usedIssueIds.length} of {p.totalWithNotes} {p.totalWithNotes === 1 ? 'issue' : 'issues'} with a fix note.
      </p>
      <Button asChild size="sm" className="self-start">
        <Link to={`/knowledge-base/${p.entryId}/edit`}>Open draft</Link>
      </Button>
    </div>
  );
}
