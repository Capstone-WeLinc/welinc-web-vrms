import { type ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Flag, Link2, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Combobox } from '@/components/ui/combobox';
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../components/shared/BadgePill';
import { MoreMenu } from '../../../components/shared/MoreMenu';
import { confirm } from '../../../components/shared/confirm/confirm';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { useToast } from '../../../context/toast';
import { useClamped } from '../../../hooks/useClamped';
import { getApiErrorMessage, getApiErrorStatus, getConflictCode } from '../../../lib/api/errors';
import { linkIssueKnowledge } from '../../../lib/api/repairApi';
import { formatDateTime, formatHours } from '../../../lib/utils/format';
import type { RepairIssue, RepairIssueStep, RepairTicket } from '../../../types';
import { GuideMatches } from './GuideMatches';
import { GuidePanel } from './GuidePanel';
import { AiGuess } from './AiParts';
import type { IssueSuggestion } from '../../../lib/api/aiApi';
import { TypicalPartsDialog } from './TypicalPartsDialog';
import { newerVersion } from '../lib/guideMatches';
import type { useEntryOptions } from '../hooks/useEntryOptions';
import { knownFixOptions } from '../lib/knownFixOptions';
import { relinkLossMessage, STEP_TAG_TOOLTIP, stepTag } from '../lib/checklist';
import {
  issueAnchor,
  issueDisplayText,
  type IssueState,
  needsResolution,
  resolutionLine,
  safetyNote,
  stripSystem,
  tickedCount,
} from '../lib/issueRow';
import { FixNotePick } from './FixNotePick';
import { hasSavedResolution } from '../lib/resolutionForm';
import { FeedbackDialog } from '../../knowledge-base/components/FeedbackDialog';
import { SuggestDialog } from '../../knowledge-base/components/SuggestDialog';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';

/** Same option shape as the repair form picker (spec 0007, AC-24, AC-27). */
interface ProgressProps {
  state: IssueState;
  ticked: number;
  total: number;
}

/** AC-3: the progress words, the same on phones (line 2) and from 768px (the right column). */
function ProgressLabel({ state, ticked, total }: ProgressProps) {
  if (state === 'returned') {
    return <BadgePill className="bg-priority-high-bg text-highlight-foreground">Returned</BadgePill>;
  }
  if (state === 'none') return <span className="text-muted-foreground">No checklist</span>;
  if (state === 'notStarted') return <span className="text-muted-foreground">Not started</span>;
  if (state === 'done') return <span className="font-medium text-success">Done</span>;
  return (
    <span className="text-foreground tabular-nums">
      {ticked} of {total}
    </span>
  );
}

/** AC-3: the 4px bar, left out (no height) for Returned and No checklist. */
function ProgressBar({ state, ticked, total, className }: ProgressProps & { className?: string }) {
  if (state === 'returned' || state === 'none') return null;
  return (
    <span aria-hidden="true" className={cn('block h-1 w-full overflow-hidden rounded-full bg-muted', className)}>
      <span
        className={cn('block h-full rounded-full', state === 'done' ? 'bg-success' : 'bg-status-in-progress-fg')}
        style={{ width: `${total ? (ticked / total) * 100 : 0}%` }}
      />
    </span>
  );
}

/** AC-3: from 768px, a fixed right column so the state words line up on every row; hidden on phones. */
function ProgressColumn(props: ProgressProps) {
  return (
    <span className="hidden w-24 shrink-0 flex-col items-end gap-1.5 pt-0.5 text-right text-caption md:flex">
      <ProgressLabel {...props} />
      <ProgressBar {...props} />
    </span>
  );
}

/** AC-3: below 768px the progress label is the first part of line 2 (hidden from 768px). */
function PhoneProgress(props: ProgressProps) {
  return (
    <>
      <span className="shrink-0 md:hidden">
        <ProgressLabel {...props} />
      </span>{' '}
    </>
  );
}

/**
 * AC-2: line 2 of a row, plain text only (the header is one button). Its parts are split by space
 * alone (`gap-3`, AC-19: never a dot). Below 768px it starts with the progress (AC-3) and may wrap,
 * each part moving down whole; from 768px it is one line where the note or the known fix name gives
 * way and ends in an ellipsis, the short parts keep their width.
 */
function RowMeta({ issue, state, status, progress }: { issue: RepairIssue; state: IssueState; status: RepairTicket['status']; progress: ProgressProps }) {
  const resolution = resolutionLine(issue);
  const line =
    'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-muted-foreground md:flex-nowrap md:gap-3 md:overflow-hidden md:whitespace-nowrap';
  if (resolution) {
    // AC-2: closed, What fixed it and the hours; open, the category line, since the resolution block shows below (AC-7)
    return (
      <>
        <span className={cn(line, 'group-data-[state=open]/trigger:hidden')}>
          <PhoneProgress {...progress} />
          {resolution.text && <span className="max-w-full min-w-0 truncate text-foreground/80">{resolution.text}</span>}
          {resolution.hours && <span className="shrink-0 tabular-nums">{resolution.hours}</span>}
        </span>
        <span className={cn(line, 'hidden group-data-[state=open]/trigger:flex')}>
          <PhoneProgress {...progress} />
          <FixParts issue={issue} />
        </span>
      </>
    );
  }
  return (
    <span className={line}>
      <PhoneProgress {...progress} />
      <FixParts issue={issue} />
      {needsResolution(issue, state, status) && <span className="shrink-0">Needs what fixed it</span>}
    </span>
  );
}

/** AC-2: the category, the known fix (or No known fix) and the Safety word. */
function FixParts({ issue }: { issue: RepairIssue }) {
  const entry = issue.knowledgeEntry;
  return (
    <>
      {/* Phones: a category wider than the line ends in an ellipsis; from 768px it keeps its width as before */}
      {issue.categoryName && <span className="max-w-full min-w-0 truncate md:shrink-0">{issue.categoryName}</span>}
      {entry ? (
        <span className="flex max-w-full min-w-0 items-center gap-1.5">
          <span className="min-w-0 truncate">Guide: {entry.name}</span>
          {entry.status !== 'ACTIVE' && (
            <span className="shrink-0">
              <StatusBadge status={entry.status} />
            </span>
          )}
        </span>
      ) : (
        <span className="shrink-0">No guide</span>
      )}
      {safetyNote(issue) && <span className="shrink-0 font-medium text-warning-text">Safety</span>}
    </>
  );
}

/** AC-8: one line of warning text above the checklist, with More only when it is cut off. */
function SafetyLine({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const { ref, clamped } = useClamped<HTMLParagraphElement>();
  return (
    <div className="flex items-start gap-2 text-body text-warning-text">
      <p ref={ref} className={cn('min-w-0 flex-1 whitespace-pre-line', !expanded && 'line-clamp-1')}>
        <span className="font-medium">Safety: </span>
        {text}
      </p>
      {(clamped || expanded) && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto shrink-0 px-0 text-warning-text"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? 'Less' : 'More'}
        </Button>
      )}
    </div>
  );
}

function StepRow({ step, enabled, onToggle }: { step: RepairIssueStep; enabled: boolean; onToggle: (checked: boolean) => void }) {
  const id = `step-${step.id}`;
  const checked = step.checkedAt != null;
  const label = (
    <label
      htmlFor={id}
      className={cn(
        // AC-9: 44px on phones, 36px from 768px
        'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-body md:min-h-9',
        enabled ? 'cursor-pointer hover:bg-muted/50' : 'cursor-default',
        // AC-9: done steps dim, with no strikethrough
        checked ? 'text-muted-foreground' : 'text-foreground',
      )}
    >
      <Checkbox
        id={id}
        aria-label={`${step.position}. ${step.text}`}
        checked={checked}
        disabled={!enabled}
        onCheckedChange={(value) => onToggle(value === true)}
        className="size-5"
      />
      <span className="min-w-0 break-words">
        <span className="text-muted-foreground tabular-nums">{step.position}.</span> {step.text}
      </span>
    </label>
  );
  const tag = stepTag(step);
  // Spec 0023, AC-13: where the plan left the known fix, beside the step
  const tagged = (row: ReactNode) =>
    tag ? (
      <li className="flex items-center gap-1">
        {row}
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="shrink-0 rounded-md px-1 text-caption text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {tag}
            </span>
          </TooltipTrigger>
          <TooltipContent>{STEP_TAG_TOOLTIP[tag]}</TooltipContent>
        </Tooltip>
      </li>
    ) : (
      <li className="flex">{row}</li>
    );
  if (!checked) return tagged(label);
  // Who ticked it and when, on hover and on focus (spec 0007, AC-28)
  return tagged(
    <Tooltip>
      <TooltipTrigger asChild>{label}</TooltipTrigger>
      <TooltipContent>
        Ticked by {step.checkedByEmail} on {formatDateTime(step.checkedAt!)}
      </TooltipContent>
    </Tooltip>,
  );
}

const quiet = 'h-11 px-2 text-muted-strong md:h-8';

export interface IssueRowProps {
  ticket: RepairTicket;
  issue: RepairIssue;
  index: number;
  /** The server's steps with this page's pending ticks (AC-3). */
  steps: RepairIssueStep[];
  state: IssueState;
  canLink: boolean;
  /** Spec 0012, AC-15: while the knowledge base is off, a linked entry is plain text. */
  knowledgeOn: boolean;
  canTick: boolean;
  entries: ReturnType<typeof useEntryOptions>;
  onToggle: (step: RepairIssueStep, checked: boolean) => void;
  /** Spec 0042: this issue's AI part; absent while AI can't be read. */
  ai?: IssueSuggestion;
  onAiChanged: () => void;
  /** Reads the ticket again, quietly. */
  onRefresh: () => void;
  /** Spec 0042, AC-12: absent without ai.use or on a finished ticket; `blocked` says why it can't run. */
  suggestAgain?: { run: () => void; blocked: string | null; busy: boolean };
  /** A relinked checklist brings its own ticks. */
  onRelinked: () => void;
  onChanged: (ticket: RepairTicket) => void;
  onStale: () => void;
  /** Spec 0019, AC-20: the issue's Edit and Remove, when the caller may edit this ticket. */
  onEdit?: () => void;
  onRemove?: () => void;
  /** Spec 0023, AC-4: Edit steps or Add steps, when the caller may edit this checklist now. */
  onEditSteps?: () => void;
}

/** Spec 0024, AC-1 to AC-10: one foldable issue. Closed it reads; open it holds the work. */
export function IssueRow(props: IssueRowProps) {
  const { ticket, issue, index, steps, state, canLink, knowledgeOn, canTick, entries } = props;
  const { onToggle, onRelinked, onChanged, onStale, onEdit, onRemove, onEditSteps, ai, onAiChanged, suggestAgain, onRefresh } = props;
  const { showToast } = useToast();
  const [changing, setChanging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [feedback, setFeedback] = useState<'FLAG' | 'NOT_FOLLOWED' | null>(null);
  const canFlag = useCan('knowledge.suggest') && knowledgeOn;
  const open = ticket.status !== 'CLOSED' && ticket.status !== 'CANCELLED';
  const entry = issue.knowledgeEntry;
  const text = stripSystem(issue.description);
  // AC-12: a repeated root cause shows once on the row; Suggest keeps the text as stored, prefix off
  const shown = issueDisplayText(text);
  const ticked = tickedCount(steps);
  const progress: ProgressProps = { state, ticked, total: steps.length };
  const n = index + 1;
  const safety = safetyNote(issue);

  const newer = newerVersion(issue);
  // Spec 0042, AC-22: whoever may verify this ticket, while it waits for sign off and after it closes
  const picksNote = ticket.can.verify && (ticket.status === 'FOR_VERIFICATION' || ticket.status === 'CLOSED') && !!issue.fixNote?.original?.trim();
  const editsGuides = useCan('knowledge.edit');
  const aiOn = useModuleOn('ai');
  const draftable = editsGuides && aiOn && ticket.status === 'CLOSED';
  const [addingParts, setAddingParts] = useState(false);
  const canAddParts = ticket.can.editCosts && open && (issue.knowledgeParts?.length ?? 0) > 0;

  /** The same guide's latest steps; asks first (spec 0044, AC-35). */
  const updateChecklist = async () => {
    if (!entry) return;
    const ok = await confirm({
      title: 'Replace the checklist?',
      description: relinkLossMessage(steps) ?? `The steps become the ones in v${newer}.`,
      confirmText: 'Update checklist',
      tone: relinkLossMessage(steps) ? 'destructive' : 'default',
    });
    if (!ok) return;
    setSaving(true);
    try {
      const updated = await linkIssueKnowledge(ticket.id, issue.id, entry.id, ticket.updatedAt, true);
      onRelinked();
      onChanged(updated);
      showToast('Checklist updated', 'success');
    } catch (err) {
      if (getApiErrorStatus(err) === 409) {
        onStale();
        return;
      }
      showToast(getApiErrorMessage(err, 'Couldn’t update the checklist.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  /**
   * Link, relink or remove (null). Asks first when ticked steps would be cleared (spec 0007, AC-29),
   * or steps added or reworded on this ticket would be lost (spec 0023, AC-14).
   */
  const link = async (entryId: string | null, suggestionId?: string) => {
    if (entry && entryId === entry.id) {
      setChanging(false);
      return;
    }
    const loss = relinkLossMessage(steps);
    if (loss) {
      const ok = await confirm({
        title: 'Replace the checklist?',
        description: loss,
        confirmText: entryId ? 'Replace' : 'Remove link',
        tone: 'destructive',
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const updated = await linkIssueKnowledge(ticket.id, issue.id, entryId, ticket.updatedAt, false, suggestionId);
      onRelinked();
      setChanging(false);
      onChanged(updated);
      showToast(entryId ? 'Guide linked' : 'Guide removed', 'success');
    } catch (err) {
      if (getConflictCode(err) === 'SUGGESTION_STALE') {
        showToast('That suggestion is out of date. Showing the latest.', 'error');
        onAiChanged();
        return;
      }
      if (getApiErrorStatus(err) === 409) {
        onStale();
        return;
      }
      showToast(getApiErrorMessage(err, 'Couldn’t change the guide.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const picker = (
    <div className="flex flex-col gap-1.5">
      <Combobox
        aria-label={entry ? `Replace the guide for issue ${n}` : `Link a guide to issue ${n}`}
        options={knownFixOptions(entries.options ?? [], issue.categoryId ?? '')}
        value={entry?.id ?? ''}
        onValueChange={(value) => void link(value)}
        placeholder={entries.options ? 'Link a guide' : 'Loading guides…'}
        searchPlaceholder="Search by name or symptom"
        emptyText="No guide matches."
        disabled={saving || !entries.options}
      />
      {entries.failed && (
        <Button type="button" variant="link" size="sm" className="h-auto self-start px-0" onClick={entries.retry}>
          Couldn’t load guides. Try again
        </Button>
      )}
    </div>
  );

  // AC-7: Change known fix only when the issue may be relinked; Open known fix while the module is on
  const canChange = canLink && entry != null;
  const canFlagIt = !!entry && canFlag;
  const hasMenu = !!(onEdit || onRemove || canChange || (entry && knowledgeOn) || canFlagIt || suggestAgain);
  const resolution = hasSavedResolution(issue);

  // AC-7: the row menu on the header line, beside the fold button and never inside it; with no menu its
  // space stays, so the progress column lines up with the rows that have one (AC-3)
  const menu = hasMenu ? (
    <MoreMenu label={`More actions for issue ${n}`} triggerClassName="size-11 md:mt-2 md:size-8">
      {onEdit && (
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden="true" />
          Edit issue
        </DropdownMenuItem>
      )}
      {canChange && (
        <DropdownMenuItem onSelect={() => setChanging(true)}>
          <Link2 aria-hidden="true" />
          Change guide
        </DropdownMenuItem>
      )}
      {entry && knowledgeOn && (
        <DropdownMenuItem asChild>
          {/* Menu text, not link blue */}
          <Link to={`/knowledge-base/${entry.id}`} className="text-popover-foreground no-underline">
            <BookOpen aria-hidden="true" />
            Open guide
          </Link>
        </DropdownMenuItem>
      )}
      {suggestAgain && (
        <DropdownMenuItem disabled={!!suggestAgain.blocked || suggestAgain.busy} onSelect={suggestAgain.run}>
          <Sparkles aria-hidden="true" />
          {/* A disabled item takes no hover, so the reason is written under it */}
          <span className="flex flex-col">
            Suggest again
            {suggestAgain.blocked && <span className="text-caption">{suggestAgain.blocked}</span>}
          </span>
        </DropdownMenuItem>
      )}
      {canFlagIt && (
        <DropdownMenuItem onSelect={() => setFeedback('FLAG')}>
          <Flag aria-hidden="true" />
          Flag this guide
        </DropdownMenuItem>
      )}
      {onRemove && (onEdit || canChange || (entry && knowledgeOn) || suggestAgain || canFlagIt) && <DropdownMenuSeparator />}
      {onRemove && (
        <DropdownMenuItem variant="destructive" onSelect={onRemove}>
          <Trash2 aria-hidden="true" />
          Remove issue
        </DropdownMenuItem>
      )}
    </MoreMenu>
  ) : (
    <span aria-hidden="true" className="size-11 shrink-0 md:size-8" />
  );

  return (
    <AccordionItem value={issue.id} id={issueAnchor(index)} className="scroll-mt-24">
      <AccordionTrigger className="min-h-11 py-3" actions={menu}>
        <span className="flex min-w-0 flex-1 gap-2">
          <span aria-hidden="true" className="w-5 shrink-0 pt-px text-body text-muted-foreground tabular-nums">
            {n}.
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="line-clamp-2 text-body font-semibold break-words text-foreground group-data-[state=open]/trigger:line-clamp-none md:line-clamp-1 md:text-group">
              <span className="sr-only">Issue {n}: </span>
              {shown}
            </span>
            <RowMeta issue={issue} state={state} status={ticket.status} progress={progress} />
            {/* AC-3: on phones the bar is a strip under the whole of line 2, even when it wraps */}
            <ProgressBar {...progress} className="mt-1 md:hidden" />
          </span>
        </span>
        <ProgressColumn {...progress} />
      </AccordionTrigger>

      {/* Outside the fold and its button, so it is on hand while the row is closed (spec 0044, AC-36) */}
      {entry && knowledgeOn && (
        <div className="flex flex-wrap items-center gap-3 pb-3 pl-7">
          <GuidePanel
            issue={issue}
            saving={saving}
            onUpdate={canLink ? () => void updateChecklist() : undefined}
            onAddParts={canAddParts ? () => setAddingParts(true) : undefined}
            onNotFollowed={canTick && open ? () => setFeedback('NOT_FOLLOWED') : undefined}
            onFlag={canFlag ? () => setFeedback('FLAG') : undefined}
            ai={ai?.suggestion?.kind === 'KNOWN_FIX' ? ai.suggestion : undefined}
            canLink={canLink}
            onAiChanged={onAiChanged}
          />
          {newer != null && <span className="text-caption font-medium text-warning-text tabular-nums">Newer version v{newer}</span>}
          {issue.knowledgeUnsafe && <span className="text-caption font-semibold text-error">Flagged unsafe, under review</span>}
        </div>
      )}
      {!entry && knowledgeOn && (canLink || ai?.suggestion?.kind === 'AI_GUESS') && (
        <div className="flex flex-wrap items-center gap-3 pb-3 pl-7">
          {canLink && (
            <GuideMatches
              issueId={issue.id}
              description={issue.description}
              saving={saving}
              onUse={(entryId, suggestionId) => void link(entryId, suggestionId)}
              ai={ai}
              onAiChanged={onAiChanged}
            />
          )}
          {ai?.suggestion?.kind === 'AI_GUESS' && <AiGuess issueId={issue.id} suggestion={ai.suggestion} records={canLink} onChanged={onAiChanged} draftable={draftable} />}
        </div>
      )}

      {/* AC-7: the safety note, the checklist, the step actions, then the resolution */}
      <AccordionContent className="flex flex-col gap-3 pl-7">
        {safety && <SafetyLine text={safety} />}

        {steps.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="sr-only" aria-live="polite">
              {ticked} of {steps.length} steps done
            </p>
            {/* AC-9: done steps stay in the list, dimmed */}
            <ol className="-ml-2 flex flex-col">
              {steps.map((step) => (
                <StepRow key={step.id} step={step} enabled={canTick} onToggle={(checked) => onToggle(step, checked)} />
              ))}
            </ol>
            {!canTick && ticket.status === 'ASSIGNED' && <p className="text-caption text-muted-foreground">Steps can be ticked once work starts.</p>}
          </div>
        )}

        {/* AC-7: one quiet Edit steps; the issue's other actions are in the row menu on the header line */}
        {onEditSteps && (
          <div className="-ml-2 flex">
            <Button type="button" variant="ghost" size="sm" className={quiet} aria-label={steps.length ? `Edit steps for issue ${n}` : `Add steps to issue ${n}`} onClick={onEditSteps}>
              {steps.length ? 'Edit steps' : 'Add steps'}
            </Button>
          </div>
        )}

        {/* AC-10: the known fix's name is on the row header; Change opens the picker here. An issue with none
            keeps the picker and Suggest a known fix. */}
        {entry ? (
          changing && (
            <div className="flex flex-col gap-2">
              {picker}
              <div className="-mx-2 flex flex-wrap gap-1">
                <Button type="button" variant="ghost" size="sm" className={cn(quiet, 'text-destructive hover:text-destructive')} disabled={saving} onClick={() => void link(null)}>
                  Remove link
                </Button>
                <Button type="button" variant="ghost" size="sm" className={quiet} disabled={saving} onClick={() => setChanging(false)}>
                  Keep it
                </Button>
              </div>
            </div>
          )
        ) : (
          knowledgeOn && (
            <div className="flex flex-col gap-2">
              {canLink && picker}
              {/* Any reader can propose a library entry from a problem with no known fix (spec 0007, AC-35) */}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto min-h-11 max-w-full self-start px-0 text-left whitespace-normal md:min-h-0"
                onClick={() => setSuggesting(true)}
              >
                Suggest a guide
              </Button>
              <SuggestDialog open={suggesting} onOpenChange={setSuggesting} kind="NEW_ENTRY" repairIssueId={issue.id} initialBody={text} />
            </div>
          )
        )}

        {resolution && (
          // AC-7: one block, the label with the hours on its right, then the note
          <div className="flex flex-col gap-1 border-t border-border pt-3 text-body">
            <p className="flex items-baseline justify-between gap-3 text-caption font-medium text-muted-foreground">
              What fixed it
              {issue.hoursSpent != null && (
                <span className="shrink-0 tabular-nums">
                  <span className="sr-only">Hours spent </span>
                  {formatHours(issue.hoursSpent)}
                </span>
              )}
            </p>
            {(issue.resolutionNote || issue.followedKnownFix) && (
              <p className="break-words whitespace-pre-line text-foreground">{issue.resolutionNote ?? 'Followed the guide'}</p>
            )}
            {picksNote && issue.fixNote && <FixNotePick ticketId={ticket.id} issueId={issue.id} note={issue.fixNote} onSaved={onRefresh} />}
          </div>
        )}
      </AccordionContent>
      {addingParts && (
        <TypicalPartsDialog ticket={ticket} lines={issue.knowledgeParts ?? []} onClose={() => setAddingParts(false)} onSaved={onChanged} onStale={onStale} />
      )}
      {/* Outside the fold, so Flag from the row menu works on a closed issue too */}
      {entry && feedback && (
        <FeedbackDialog open onOpenChange={(next) => !next && setFeedback(null)} entryId={entry.id} entryName={entry.name} kind={feedback} issueId={issue.id} />
      )}
    </AccordionItem>
  );
}
