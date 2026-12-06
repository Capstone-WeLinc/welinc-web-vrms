import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { MechanicSuggestion } from '../../../lib/api/knowledgeApi';
import { formatDateTime } from '../../../lib/utils/format';

/** One mechanic's suggestion with Open or Create, Mark done and Dismiss (spec 0007, AC-34). */
export function MechanicSuggestionRow({
  suggestion,
  busy,
  onOpen,
  onResolve,
}: {
  suggestion: MechanicSuggestion;
  busy: boolean;
  onOpen: () => void;
  onResolve: (status: 'ACCEPTED' | 'DISMISSED') => void;
}) {
  const change = suggestion.kind === 'CHANGE';
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{change ? 'Change' : 'New entry'}</Badge>
        {change && suggestion.entry && (
          <Link
            to={`/knowledge-base/${suggestion.entry.id}`}
            className="rounded-md text-body font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {suggestion.entry.name}
          </Link>
        )}
      </div>
      <p className="text-body break-words whitespace-pre-line text-foreground">{suggestion.body}</p>
      <p className="text-caption text-muted-foreground tabular-nums">
        {suggestion.createdByEmail} · {formatDateTime(suggestion.createdAt)}
        {suggestion.source && (
          <>
            {' · from '}
            <Link to={`/repairs/${suggestion.source.ticketId}`} className="font-medium text-primary underline-offset-4 hover:underline">
              {suggestion.source.repairNumber}
            </Link>
          </>
        )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" disabled={busy} onClick={onOpen}>
          {change ? 'Open entry' : 'Create entry'}
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => onResolve('ACCEPTED')}>
          Mark done
        </Button>
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onResolve('DISMISSED')}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}

