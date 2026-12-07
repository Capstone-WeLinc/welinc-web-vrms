import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatHours, formatReadableDate } from '../../../lib/utils/format';
import type { AiSuggestion } from '../../../lib/api/aiApi';
import type { RepairIssue } from '../../../types';
import { useShownSuggestion } from '../hooks/useAiSuggestions';
import { AiNotes } from './AiParts';
import { newerVersion, partsLine } from '../lib/guideMatches';
import { safetyNote } from '../lib/issueRow';

interface GuidePanelProps {
  issue: RepairIssue;
  saving: boolean;
  /** Left out when the viewer can't relink: a newer version then shows as a note only. */
  onUpdate?: () => void;
  onAddParts?: () => void;
  onNotFollowed?: () => void;
  onFlag?: () => void;
  /** The AI's part for this issue, when it is about the linked guide. */
  ai?: AiSuggestion;
  canLink: boolean;
  onAiChanged: () => void;
}

/** A linked issue's guide, behind one button (spec 0044, AC-35 and AC-36). */
export function GuidePanel({ issue, saving, onUpdate, onAddParts, onNotFollowed, onFlag, ai, canLink, onAiChanged }: GuidePanelProps) {
  const [open, setOpen] = useState(false);
  const entry = issue.knowledgeEntry;
  const notes = ai && ai.entry?.id === entry?.id ? ai : null;
  useShownSuggestion(issue.id, notes, open && canLink);
  if (!entry) return null;
  const hours = entry.typicalHours ?? entry.estimatedHours;
  const result = [issue.knowledgeHeadline?.label, hours == null ? null : `about ${formatHours(hours)}`].filter(Boolean).join(', ');
  const newer = newerVersion(issue);
  const safety = safetyNote(issue);
  const parts = issue.knowledgeParts ?? [];
  /** The dialogs these open take over, so the panel closes first. */
  const act = (run: () => void) => () => {
    setOpen(false);
    run();
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-11 md:h-8">
          Guide
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Guide" className="flex w-80 flex-col gap-3 sm:w-96">
        <div className="flex flex-col">
          <p className="text-body font-semibold break-words text-foreground">
            {entry.name}
            {issue.knowledgeVersion != null && <span className="ml-2 font-medium text-muted-foreground tabular-nums">v{issue.knowledgeVersion}</span>}
          </p>
          {result && <p className="text-caption text-muted-foreground tabular-nums">{result}</p>}
        </div>
        {issue.knowledgeUnsafe && (
          <p className="flex items-start gap-2 rounded-lg border border-error bg-error-bg px-3 py-2 text-body text-foreground">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-error" />
            <span>
              <span className="font-semibold">Flagged unsafe on {formatReadableDate(issue.knowledgeUnsafe.flaggedAt)}: under review.</span> {issue.knowledgeUnsafe.note}
            </span>
          </p>
        )}
        {safety && <p className="rounded-lg bg-warning-bg px-3 py-2 text-body whitespace-pre-line text-warning-text">{safety}</p>}
        {newer != null && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-body font-medium text-foreground tabular-nums">Newer version v{newer}</span>
            {onUpdate && (
              <Button type="button" variant="outline" size="sm" disabled={saving} onClick={act(onUpdate)}>
                Update checklist
              </Button>
            )}
          </div>
        )}
        {parts.length > 0 && <p className="text-body break-words text-foreground">Parts: {partsLine(parts)}</p>}
        {notes && <AiNotes suggestion={notes} onChanged={onAiChanged} />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-divider pt-2">
          {onAddParts && (
            <Button type="button" variant="link" size="sm" className="px-0" onClick={act(onAddParts)}>
              Add typical parts
            </Button>
          )}
          {onNotFollowed && (
            <Button type="button" variant="link" size="sm" className="px-0" onClick={act(onNotFollowed)}>
              Didn’t follow it? Say why
            </Button>
          )}
          {onFlag && (
            <Button type="button" variant="link" size="sm" className="px-0" onClick={act(onFlag)}>
              Flag
            </Button>
          )}
          <Link to={`/knowledge-base/${entry.id}`} className="ml-auto text-caption font-semibold text-primary">
            Open guide
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
