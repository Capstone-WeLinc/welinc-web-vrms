import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { recordOffers, searchForIssue, type KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { matchLine, matchOffers, shouldRecord } from '../lib/guideMatches';

const MATCHES = 3;

// The key is `issueId|description`, so an edited issue searches again.
const fetchMatches = (key: string) => searchForIssue(key.slice(0, key.indexOf('|')), MATCHES);

interface MatchListProps {
  issueId: string;
  description: string;
  saving: boolean;
  onUse: (entryId: string) => void;
}

function MatchList({ issueId, description, saving, onUse }: MatchListProps) {
  const matches = useLoad(`${issueId}|${description}`, fetchMatches, 'The matches didn’t load.');
  const shown: KnowledgeEntrySummary[] | null = matches.data?.data ?? null;

  // What is on screen is recorded once per ranking (AC-38).
  useEffect(() => {
    if (shown && shown.length > 0 && shouldRecord(issueId, shown)) void recordOffers(issueId, matchOffers(shown)).catch(() => {});
  }, [issueId, shown]);

  if (matches.state === 'error') {
    return (
      <Button type="button" variant="link" size="sm" className="h-auto self-start px-0" onClick={matches.retry}>
        Couldn’t load matches. Try again
      </Button>
    );
  }
  if (!shown) return <Skeleton className="h-16 w-full" />;
  if (shown.length === 0) return <p className="text-body text-muted-foreground">No guide matches this issue.</p>;
  return (
    <ul className="flex flex-col divide-y divide-divider">
      {shown.map((match) => (
        <li key={match.id} className="flex items-center gap-3 py-2 first:pt-0">
          <div className="flex min-w-0 flex-1 flex-col">
            <Link to={`/knowledge-base/${match.id}`} className="rounded-md text-body font-medium break-words text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {match.name}
            </Link>
            <span className="text-caption text-muted-foreground tabular-nums">{matchLine(match)}</span>
          </div>
          <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={saving} aria-label={`Use this guide: ${match.name}`} onClick={() => onUse(match.id)}>
            Use this guide
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** An unlinked issue's best matches, at most three, behind one button (spec 0044, AC-36). */
export function GuideMatches(props: MatchListProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-11 self-start md:h-8">
          Find a guide
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Best matches" className="flex w-80 flex-col gap-2 sm:w-96">
        <h4 className="text-body font-semibold text-foreground">Best matches</h4>
        <MatchList {...props} />
        <Link to="/knowledge-base" className="self-start text-caption font-semibold text-primary">
          Search all guides
        </Link>
      </PopoverContent>
    </Popover>
  );
}
