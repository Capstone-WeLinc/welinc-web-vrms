import { Link } from 'react-router-dom';

import { StatusBadge } from '../../../components/shared/StatusBadge';
import type { KnowledgeEntrySummary } from '../../../lib/api/knowledgeApi';
import { didntComeBackHelp } from '../lib/guideHeadline';
import { firstSentence } from '../lib/libraryFilters';
import { appliesLabel, ROW_GRID } from '../lib/rowLayout';

interface EntryRowProps {
  entry: KnowledgeEntrySummary;
  isEditor: boolean;
  /** Where the guide's back link returns: this library view. */
  from: string;
}

/** One guide in the list: its name, one muted line of what the truck does, then system and part. A click opens the guide. */
export function EntryRow({ entry, isEditor, from }: EntryRowProps) {
  const doing = entry.symptom || firstSentence(entry.symptoms);
  return (
    <li className="border-b border-divider hover:bg-accent">
      <Link
        to={`/knowledge-base/${entry.id}`}
        state={{ from }}
        className="flex min-h-14 min-w-0 flex-col justify-center px-4 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className={ROW_GRID}>
          <span className="flex min-w-0 flex-col gap-0.5 lg:col-span-5">
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-body font-semibold text-foreground">{entry.name}</span>
              {isEditor && entry.status !== 'ACTIVE' && <StatusBadge status={entry.status} />}
            </span>
            {doing && <span className="truncate text-caption text-muted-foreground">{doing}</span>}
            <span className="text-caption text-muted-foreground">
              {entry.category.name}
              {entry.component ? ` / ${entry.component.name}` : ''}
            </span>
            {entry.highlight && (
              <span className="text-caption text-muted-foreground">
                Matches <Highlighted html={entry.highlight} />
              </span>
            )}
            {isEditor && entry.needsReview && (
              <span className="flex items-center gap-2 text-caption text-muted-foreground">
                <span className="rounded-md bg-warning-bg px-2 py-0.5 font-semibold text-warning-text">Needs review</span>
                <span className="min-w-0 truncate">{entry.needsReview}</span>
              </span>
            )}
          </span>
          <span className="hidden text-body text-foreground lg:col-span-3 lg:block">{appliesLabel(entry.appliesTo)}</span>
          <span className="text-caption text-muted-foreground tabular-nums lg:col-span-2 lg:text-body lg:text-foreground">
            <FixedFirstTime entry={entry} />
          </span>
        </span>
      </Link>
    </li>
  );
}

/** The share of trucks that didn't come back, with "18 of 23" when the counts are there, or a plain note below the minimum number of uses. */
export function FixedFirstTime({ entry }: { entry: Pick<KnowledgeEntrySummary, 'fixedFirstTime' | 'fixedFirstTimeCount' | 'ratedUses' | 'repeatWindowDays'> }) {
  const { fixedFirstTime: value, fixedFirstTimeCount: fixed, ratedUses: rated } = entry;
  if (value == null) return <span title={didntComeBackHelp(entry.repeatWindowDays)}>Too few uses</span>;
  return (
    <span title={didntComeBackHelp(entry.repeatWindowDays)}>
      {value}%{fixed != null && rated != null && <span className="ml-1.5 text-caption font-normal text-muted-foreground">{`${fixed} of ${rated}`}</span>}
    </span>
  );
}

const UNESCAPE: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>' };
const unescape = (text: string) => text.replace(/&(amp|lt|gt);/g, (m) => UNESCAPE[m] ?? m);

/** The server's headline: escaped text with matches in <mark>. Parsed here, never set as HTML. */
function Highlighted({ html }: { html: string }) {
  const parts = html.split(/(<mark>.*?<\/mark>)/s);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith('<mark>') ? (
          <mark key={i} className="rounded-sm bg-highlight/40 px-0.5 text-foreground">
            {unescape(part.slice(6, -7))}
          </mark>
        ) : (
          <span key={i}>{unescape(part)}</span>
        ),
      )}
    </>
  );
}
