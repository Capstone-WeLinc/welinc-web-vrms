import { Accordion } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { DetailSection } from '../../../components/shared/DetailSection';
import { useToast } from '../../../context/toast';
import { runSuggestions } from '../../../lib/api/aiApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';
import type { RepairIssue, RepairTicket } from '../../../types';
import { useTicketFiles } from '../hooks/ticketFiles';
import { useAiSuggestions } from '../hooks/useAiSuggestions';
import { useEntryOptions } from '../hooks/useEntryOptions';
import { useTicketView } from '../hooks/useTicketView';
import { useTickOverrides } from '../hooks/useTickOverrides';
import { aiRunReason } from '../lib/aiRun';
import { issueState, summaryCounts, summaryText } from '../lib/issueRow';
import { isClosed } from '../lib/nextAction';
import { IssueRow } from './IssueRow';

interface IssuesSectionProps {
  ticket: RepairTicket;
  /** The viewer may work this ticket (an admin, or the assigned mechanic or chief) and it isn't read only. */
  canWork: boolean;
  onChanged: (ticket: RepairTicket) => void;
  /** A 409: the page says so and loads the latest ticket. */
  onStale: () => void;
  /** Reads the ticket again without a toast (a fix note pick, or a tidy still being written). */
  onRefresh: () => void;
  /** Spec 0023, AC-2 and AC-4: opens Edit steps for an issue; null when the caller can't edit steps now. */
  onEditSteps?: ((issue: RepairIssue) => void) | null;
  /** Spec 0019, AC-14 to AC-16: Add issue, and each issue's Edit and Remove; null when the caller can't edit. */
  edit?: {
    onAdd: () => void;
    onEdit: (issue: RepairIssue) => void;
    onRemove: (issue: RepairIssue, taggedPhotos: number) => void;
  } | null;
}

/** Spec 0024: the issues as foldable rows, each with its progress and state. */
export function IssuesSection({ ticket, canWork, onChanged, onStale, onRefresh, onEditSteps, edit }: IssuesSectionProps) {
  const list = useTicketFiles().attachments.list;
  const issues = ticket.issues ?? [];
  const knowledgeOn = useModuleOn('knowledge');
  const canLink = knowledgeOn && canWork && (ticket.status === 'ASSIGNED' || ticket.status === 'IN_PROGRESS');
  const canTick = canWork && ticket.status === 'IN_PROGRESS';
  const entries = useEntryOptions(canLink);
  const usesAi = useCan('ai.use');
  const ai = useAiSuggestions(ticket.id, ticket.updatedAt, usesAi && knowledgeOn);
  const { showToast } = useToast();
  // Spec 0042, AC-12: one manual run at a time; 'all' or the issue being redone
  const [running, setRunning] = useState<string | null>(null);
  const runStatus = !isClosed(ticket) && issues.length > 0 ? ai.status : null;
  const runBlocked = runStatus ? aiRunReason(runStatus) : null;
  const suggest = async (issueId?: string) => {
    setRunning(issueId ?? 'all');
    try {
      await runSuggestions(ticket.id, issueId);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'AI is unavailable right now. Try again in a moment.'), 'error');
    } finally {
      setRunning(null);
      // Also after a failure: it may have opened the pause
      ai.reload();
    }
  };
  // AC-3: one set of pending ticks for the whole list, so every reader sees the same steps
  const ticks = useTickOverrides(ticket.id, issues);
  const rows = issues.map((issue) => {
    const steps = ticks.stepsOf(issue);
    return { issue, steps, state: issueState(issue, steps) };
  });
  const view = useTicketView(
    ticket.id,
    ticket.status,
    rows.map((row) => ({ id: row.issue.id, state: row.state })),
  );
  return (
    <DetailSection
      title="Issues"
      className="md:gap-2"
      action={
        edit || runStatus ? (
          <div className="flex flex-wrap justify-end gap-2">
            {runStatus && (
              // The reason sits on the wrapper: a disabled button gets no hover
              <span title={runBlocked ?? undefined}>
                <Button variant="ghost" size="sm" loading={running === 'all'} disabled={!!runBlocked || running !== null} onClick={() => void suggest()}>
                  Suggest for all issues
                </Button>
              </span>
            )}
            {edit && (
              <Button variant="outline" size="sm" onClick={edit.onAdd}>
                Add issue
              </Button>
            )}
          </div>
        ) : null
      }
    >
      {issues.length === 0 ? (
        <p className="text-body text-muted-foreground">No issues logged.</p>
      ) : (
        <div className="flex flex-col">
          {/* AC-6: the ticket's progress at a glance, with no controls */}
          <p className="border-b border-border pb-2 text-caption text-muted-foreground tabular-nums">{summaryText(summaryCounts(rows))}</p>
          <Accordion type="multiple" value={view.open} onValueChange={view.setOpen} className="flex flex-col divide-y divide-border">
            {rows.map(({ issue, steps, state }, index) => (
              <IssueRow
                key={issue.id}
                ticket={ticket}
                issue={issue}
                index={index}
                steps={steps}
                state={state}
                canLink={canLink}
                knowledgeOn={knowledgeOn}
                ai={ai.byIssue.get(issue.id)}
                onAiChanged={ai.reload}
                suggestAgain={runStatus ? { run: () => void suggest(issue.id), blocked: runBlocked, busy: running !== null } : undefined}
                canTick={canTick}
                entries={entries}
                onToggle={(step, checked) => void ticks.toggle(issue, step, checked)}
                onRelinked={() => ticks.clearIssue(issue.id)}
                onChanged={onChanged}
                onStale={onStale}
                onRefresh={onRefresh}
                onEdit={edit ? () => edit.onEdit(issue) : undefined}
                onEditSteps={onEditSteps ? () => onEditSteps(issue) : undefined}
                // Spec 0019, AC-17: a ticket always keeps one issue, so the last one has no Remove
                onRemove={
                  edit && issues.length > 1
                    ? () => edit.onRemove(issue, (list?.items ?? []).filter((file) => file.issueId === issue.id).length)
                    : undefined
                }
              />
            ))}
          </Accordion>
        </div>
      )}
    </DetailSection>
  );
}
