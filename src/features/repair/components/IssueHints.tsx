import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getIssueHints,
  HINT_MIN_CHARS,
  HINT_TEXT_MAX,
  type FixOffer,
  type HintsRequest,
  type IssueHintsResult,
} from '../../../lib/api/aiApi';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';

const LINK = 'font-medium text-primary underline-offset-2 hover:underline';

interface IssueHintsProps extends HintsRequest {
  /** Picks the guide, as the guide picker does; without it the name opens the guide. */
  onPick?: (entryId: string) => void;
  /** The guides now shown, for the save body. */
  onOffers?: (offers: FixOffer[]) => void;
}

/**
 * Spec 0042, AC-15 and AC-16: quiet hints under a typed issue. They never block a save, and a
 * failed call shows nothing. Links open in a new tab so the form stays as typed.
 */
export function IssueHints({ onPick, onOffers, ...request }: IssueHintsProps) {
  const aiOn = useModuleOn('ai');
  const usesAi = useCan('ai.use');
  const knowledgeOn = useModuleOn('knowledge');
  const text = request.text.trim().slice(0, HINT_TEXT_MAX);
  const enabled = aiOn && usesAi && text.length >= HINT_MIN_CHARS;
  const body = enabled
    ? JSON.stringify({ ...request, text, draftIssues: request.draftIssues?.map((d) => d.slice(0, HINT_TEXT_MAX)) })
    : '';
  const settled = useDebouncedValue(body, 700);
  const [hints, setHints] = useState<IssueHintsResult | null>(null);
  const offersRef = useRef(onOffers);
  useEffect(() => {
    offersRef.current = onOffers;
  });

  useEffect(() => {
    if (!settled) return;
    const abort = new AbortController();
    getIssueHints(JSON.parse(settled) as HintsRequest, abort.signal)
      .then((result) => {
        setHints(result);
        if (!knowledgeOn || result.knownFixes.length === 0) return;
        offersRef.current?.(
          result.knownFixes.slice(0, 3).map((fix, index) => ({
            entryId: fix.entryId,
            rank: index + 1,
            source: result.meaning ? 'AI' : 'WORD_SEARCH',
            surface: 'AI_TYPING',
          })),
        );
      })
      .catch(() => {
        if (!abort.signal.aborted) setHints(null);
      });
    return () => abort.abort();
  }, [settled, knowledgeOn]);

  const shown = enabled ? hints : null;
  const ticketLink = (hint: { ticketId: string; repairNumber: string }) => (
    <Link to={`/repairs/${hint.ticketId}`} target="_blank" className={LINK}>
      {hint.repairNumber}
    </Link>
  );

  return (
    <div aria-live="polite" className="flex flex-col gap-1 text-caption text-muted-foreground empty:hidden">
      {shown?.alreadyListed.map((number) => <p key={`listed-${number}`}>Already listed: issue {number}</p>)}
      {shown?.alreadyOpen.map((hint) => (
        <p key={`open-${hint.ticketId}-${hint.issue}`}>
          Already open: {ticketLink(hint)}, issue {hint.issue}
        </p>
      ))}
      {shown?.repeat.map((hint) => (
        <p key={`repeat-${hint.ticketId}-${hint.issue}`}>
          Repeat repair: same fix closed {hint.daysAgo === 0 ? 'today' : `${hint.daysAgo} ${hint.daysAgo === 1 ? 'day' : 'days'} ago`} on{' '}
          {ticketLink(hint)}
        </p>
      ))}
      {knowledgeOn &&
        shown?.knownFixes.slice(0, 3).map((fix) => (
          <p key={fix.entryId}>
            Looks like:{' '}
            {onPick ? (
              <button type="button" className={`${LINK} text-left`} onClick={() => onPick(fix.entryId)}>
                {fix.name}
              </button>
            ) : (
              <Link to={`/knowledge-base/${fix.entryId}`} target="_blank" className={LINK}>
                {fix.name}
              </Link>
            )}
            {fix.match != null && <span className="tabular-nums">, {fix.match}%</span>}
          </p>
        ))}
    </div>
  );
}
