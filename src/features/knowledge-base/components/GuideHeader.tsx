import { Link } from 'react-router-dom';
import { MessageSquarePlus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PriorityBadge } from '../../../components/shared/PriorityBadge';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import type { KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { formatReadableDate } from '../../../lib/utils/format';
import { formatHoursMinutes } from '../lib/entryFormat';
import { GUIDE_TABS, type GuideTab, didntComeBackHelp, headlineCounts, reviewLines } from '../lib/guideHeadline';
import { EntryActions } from './EntryActions';
import { MarkReviewedButton } from './MarkReviewedButton';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-caption font-medium text-muted-foreground">{label}</dt>
      <dd className="text-body text-foreground">{children}</dd>
    </div>
  );
}

const Divider = () => <span aria-hidden="true" className="hidden h-10 w-px bg-divider lg:block" />;

/** Waiting items for editors: the yearly check with Still correct, then what is waiting in Suggestions. */
function Attention({ entry, canPublish, onChanged, onStale }: { entry: KnowledgeEntryDetail; canPublish: boolean; onChanged: () => void; onStale: () => void }) {
  const { dueSince, others } = reviewLines(entry);
  const waiting = entry.alsoWaiting;
  const changes = waiting?.suggestedChanges ?? 0;
  const flags = waiting?.feedbackRows ?? 0;
  if (!dueSince && others.length === 0 && changes + flags === 0) return null;
  const parts = [changes > 0 ? `${changes} suggested ${changes === 1 ? 'change' : 'changes'}` : null, flags > 0 ? `${flags} ${flags === 1 ? 'flag' : 'flags'}` : null].filter(Boolean);
  const row = 'flex items-center gap-3.5 px-3.5 py-2';
  return (
    <div role="status" className="min-w-0 flex-1 divide-y divide-warning/40 rounded-lg border border-warning bg-warning-bg text-warning-text">
      {dueSince && (
        <div className={row}>
          <p className="min-w-0 flex-1">
            <span className="text-body font-semibold">Yearly check was due {formatReadableDate(dueSince)}</span>
            <span className="block text-caption">Press Still correct if nothing changed: the next check moves a year ahead.</span>
          </p>
          {canPublish && <MarkReviewedButton entry={entry} onDone={onChanged} onStale={onStale} />}
        </div>
      )}
      {others.map((r) => (
        <div key={r.code} className={row}>
          <p className="min-w-0 flex-1 text-body font-semibold">{r.text}</p>
        </div>
      ))}
      {parts.length > 0 && (
        <div className={row}>
          <p className="min-w-0 flex-1 text-body font-semibold">
            {parts.join(' and ')} {changes + flags === 1 ? 'is' : 'are'} waiting
          </p>
          <Link to="/knowledge-base/suggestions" className="shrink-0 text-body font-medium text-primary hover:underline">
            Open in Suggestions
          </Link>
        </div>
      )}
    </div>
  );
}

/** The guide's header card: title, labelled facts, the one headline stat, the waiting box and the tabs. */
export function GuideHeader({
  entry,
  isEditor,
  canPublish,
  suggests,
  onSuggest,
  tab,
  onTab,
  onChanged,
  onStale,
}: {
  entry: KnowledgeEntryDetail;
  isEditor: boolean;
  canPublish: boolean;
  suggests: boolean;
  onSuggest: () => void;
  tab: GuideTab;
  onTab: (tab: GuideTab) => void;
  onChanged: (next: KnowledgeEntryDetail) => void;
  onStale: () => void;
}) {
  const { headline, stats } = entry;
  const hours = stats.typicalHours ?? stats.estimatedHours;
  return (
    <Card className="mb-4 gap-0 p-5 pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="min-w-0 text-heading font-semibold tracking-tight break-words text-foreground">{entry.name}</h1>
        {isEditor ? (
          <EntryActions entry={entry} onChanged={onChanged} onStale={onStale} />
        ) : suggests ? (
          <Button variant="outline" size="touch" className="md:h-10 md:text-body" onClick={onSuggest}>
            <MessageSquarePlus aria-hidden="true" />
            Suggest a change
          </Button>
        ) : undefined}
      </div>
      <dl className="mt-2.5 flex flex-wrap gap-x-10 gap-y-3">
        <Field label="Component">
          {entry.category.name}
          {entry.component && ` › ${entry.component.name}`}
        </Field>
        {entry.version != null && (
          <Field label="Version">
            <span className="tabular-nums">{`v${entry.version}, published ${formatReadableDate(entry.publishedAt ?? entry.updatedAt)} by ${entry.publishedByName ?? entry.updatedByEmail}`}</span>
          </Field>
        )}
        <Field label="Suggested priority">
          <PriorityBadge priority={entry.suggestedPriority} />
        </Field>
        <Field label="Status">
          <StatusBadge status={entry.status} />
        </Field>
      </dl>
      {(headline || hours != null || isEditor) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-divider pt-3">
          {headline && (
            <div className="flex items-center gap-3.5">
              {headline.percent != null && <span className="text-display leading-none font-semibold tracking-tight text-foreground tabular-nums">{headline.percent}%</span>}
              <div className="flex flex-col">
                {headline.percent != null ? (
                  <>
                    <span className="text-body font-semibold whitespace-nowrap text-foreground">
                      <span title={didntComeBackHelp(headline.repeatWindowDays)} className="cursor-help underline decoration-dotted underline-offset-4">
                        didn’t come back
                      </span>
                    </span>
                    <span className="text-caption whitespace-nowrap text-muted-foreground tabular-nums">{headlineCounts(headline)}</span>
                  </>
                ) : (
                  <>
                    <span className="text-body font-semibold text-foreground">Not enough uses yet</span>
                    <span className="text-caption text-muted-foreground tabular-nums">{`${headline.uses} of ${headline.minUses} uses needed`}</span>
                  </>
                )}
              </div>
            </div>
          )}
          {hours != null && (
            <>
              <Divider />
              <div className="flex flex-col whitespace-nowrap">
                <span className="text-body font-semibold text-foreground tabular-nums">{`${stats.typicalHours != null ? 'About ' : 'Estimate '}${formatHoursMinutes(hours)}`}</span>
                <span className="text-caption text-muted-foreground">average time per repair ticket</span>
              </div>
            </>
          )}
          {isEditor && (
            <>
              <Divider />
              <Attention entry={entry} canPublish={canPublish} onChanged={() => onStale()} onStale={onStale} />
            </>
          )}
        </div>
      )}
      {isEditor && (
        <nav aria-label="Guide sections" className="-mx-5 mt-3 flex gap-7 border-t border-divider px-5">
          {GUIDE_TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => onTab(id)}
              className={cn(
                'relative h-11 text-body font-medium outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                tab === id ? 'font-semibold text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary' : 'text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
    </Card>
  );
}
