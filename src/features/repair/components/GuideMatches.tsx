import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { recordOffers, searchForIssue, type KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import type { IssueSuggestion } from '../../../lib/api/aiApi';
import { fillMatches, matchLine, matchOffers, partsLine, shouldRecord } from '../lib/guideMatches';
import { useShownSuggestion } from '../hooks/useAiSuggestions';
import { AiNotes } from './AiParts';

const MATCHES = 3;

// The key is `issueId|description`, so an edited issue searches again.
const fetchMatches = (key: string) => searchForIssue(key.slice(0, key.indexOf('|')), MATCHES);

interface MatchListProps {
  issueId: string;
  description: string;
  saving: boolean;
  onUse: (entryId: string, suggestionId?: string) => void;
  /** Absent when AI is off, unreadable or not for this viewer: the word matches then stand alone. */
  ai?: IssueSuggestion;
  onAiChanged: () => void;
}

function MatchList({ issueId, description, saving, onUse, ai, onAiChanged }: MatchListProps) {
  const matches = useLoad(`${issueId}|${description}`, fetchMatches, 'The matches didn’t load.');
  const suggestion = ai?.suggestion?.kind === 'KNOWN_FIX' && ai.suggestion.entry ? ai.suggestion : null;
  const aiEntryId = suggestion?.entry?.id;
  const found = matches.data?.data;
  const shown: KnowledgeEntrySummary[] | null = useMemo(() => (found ? fillMatches(found, aiEntryId) : null), [found, aiEntryId]);
  useShownSuggestion(issueId, suggestion, true);

  // What is on screen is recorded once per ranking (AC-38).
  useEffect(() => {
    if (shown && shown.length > 0 && shouldRecord(issueId, shown)) void recordOffers(issueId, matchOffers(shown, aiEntryId ? 2 : 1)).catch(() => {});
  }, [issueId, shown, aiEntryId]);

  const aiBlock = (
    <>
      {ai?.state === 'PENDING' && <p className="text-caption text-muted-foreground">AI is looking…</p>}
      {ai?.state === 'STALE' && <p className="text-caption text-muted-foreground">Out of date, refreshing</p>}
      {suggestion?.entry && (
        <div className="flex flex-col gap-1 border-b border-divider pb-2">
          <div className="flex items-center gap-3">
            <div className="flex min-w-0 flex-1 flex-col">
              <Link to={`/knowledge-base/${suggestion.entry.id}`} className="rounded-md text-body font-medium break-words text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                {suggestion.entry.name}
              </Link>
              <span className="text-caption text-muted-foreground tabular-nums">
                {suggestion.matchPercent != null && `${suggestion.matchPercent}% match, `}
                {suggestion.entry.stepCount === 1 ? '1 step' : `${suggestion.entry.stepCount} steps`}
              </span>
              {suggestion.entry.parts.length > 0 && <span className="text-caption break-words text-muted-foreground">Parts: {partsLine(suggestion.entry.parts)}</span>}
            </div>
            <Button type="button" variant="outline" size="sm" className="shrink-0" disabled={saving} aria-label={`Use this guide: ${suggestion.entry.name}`} onClick={() => onUse(suggestion.entry!.id, suggestion.id)}>
              Use this guide
            </Button>
          </div>
          <AiNotes suggestion={suggestion} onChanged={onAiChanged} />
        </div>
      )}
    </>
  );

  if (matches.state === 'error') {
    return (
      <Button type="button" variant="link" size="sm" className="h-auto self-start px-0" onClick={matches.retry}>
        Couldn’t load matches. Try again
      </Button>
    );
  }
  if (!shown) return <Skeleton className="h-16 w-full" />;
  if (shown.length === 0 && !suggestion) {
    return (
      <>
        {aiBlock}
        <p className="text-body text-muted-foreground">No guide matches this issue.</p>
      </>
    );
  }
  return (
    <>
    {aiBlock}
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
    </>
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
