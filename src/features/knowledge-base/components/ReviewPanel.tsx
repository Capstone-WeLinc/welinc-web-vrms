import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { confirm } from '../../../components/shared/confirm/confirm';
import { refreshNavCounts } from '../../../lib/navCounts';
import { useToast } from '../../../context/toast';
import { draftGuide, getExistingDraft, reviewSuggestionFlags, type AiFlagPayload } from '../../../lib/api/aiApi';
import { getApiErrorMessage } from '../../../lib/api/errors';
import {
  decideTicketChange,
  dismissGroup,
  resolveSuggestion,
  type MechanicSuggestion,
  type ReviewRow,
  type SuggestionGroup,
  type TicketChangeGroup,
} from '../../../lib/api/knowledgeApi';
import { useCan, useModuleOn } from '../../../lib/permissions/usePermissions';
import { FROM_SUGGESTIONS, groupOrigin, suggestionOrigin } from '../lib/editorOrigin';
import { useEntry } from '../hooks/useKnowledgeData';
import { AiDraftRow, AiFlagRow } from './AiReviewRows';
import { MarkReviewedButton } from './MarkReviewedButton';
import { MechanicSuggestionRow } from './MechanicSuggestionRow';
import { SuggestionGroupCard } from './SuggestionGroupCard';

/** The side panel of the To review list: the row's details and the actions for its type (AC-28). */
export function ReviewPanel({ row, onChanged }: { row: ReviewRow; onChanged: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const canPublish = useCan('knowledge.publish');
  const [busy, setBusy] = useState(false);
  const aiOn = useModuleOn('ai');
  const [drafting, setDrafting] = useState(false);
  const entry = useEntry(row.type === 'NEEDS_REVIEW' ? row.entryId : null);

  const run = async (work: () => Promise<unknown>, done: string, fail: string) => {
    setBusy(true);
    try {
      await work();
      showToast(done, 'success');
      onChanged();
    } catch (err) {
      showToast(getApiErrorMessage(err, fail), 'error');
      onChanged();
    } finally {
      setBusy(false);
    }
  };
  const openEditor = (origin: ReturnType<typeof groupOrigin>) => navigate(`/knowledge-base/new?from=${FROM_SUGGESTIONS}`, { state: { origin } });

  /** Spec 0042, AC-20: one AI call, then the draft opens in the editor. */
  const draft = async (issueIds: string[]) => {
    setDrafting(true);
    try {
      const made = await draftGuide(issueIds);
      refreshNavCounts();
      navigate(`/knowledge-base/${made.entryId}/edit`);
    } catch (err) {
      showToast(getApiErrorMessage(err, 'AI is unavailable right now. Try again in a moment.'), 'error');
      const existing = getExistingDraft(err);
      if (existing) navigate(`/knowledge-base/${existing}/edit`);
      else setDrafting(false);
    }
  };

  if (row.type === 'AI_FLAGS') {
    return (
      <AiFlagRow
        row={row}
        busy={busy}
        onReview={(decision) =>
          void run(
            () => reviewSuggestionFlags((row.payload as AiFlagPayload).suggestionId, decision),
            decision === 'KEEP' ? 'The AI part shows again' : 'The AI part stays hidden',
            'Couldn’t save that decision.',
          )
        }
      />
    );
  }

  if (row.type === 'AI_DRAFTS') return <AiDraftRow row={row} />;

  if (row.type === 'NEEDS_REVIEW' && row.entryId) {
    const reasons = (row.payload as { reasons: { text: string }[] }).reasons;
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-group font-semibold break-words text-foreground">{row.title}</h2>
        <ul className="flex flex-col gap-1 text-body text-foreground">
          {reasons.map((r) => (
            <li key={r.text}>{r.text}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to={`/knowledge-base/${row.entryId}`}>Open guide</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to={`/knowledge-base/${row.entryId}/edit`}>Edit</Link>
          </Button>
          {canPublish && entry.data && <MarkReviewedButton entry={entry.data} onDone={onChanged} onStale={entry.retry} />}
          {canPublish && !entry.data && entry.state === 'loading' && <Skeleton className="h-9 w-20" />}
        </div>
      </div>
    );
  }

  if (row.type === 'FROM_MECHANICS') {
    const s = row.payload as MechanicSuggestion;
    return (
      <MechanicSuggestionRow
        suggestion={s}
        busy={busy}
        onOpen={() => (s.kind === 'CHANGE' && s.entry ? navigate(`/knowledge-base/${s.entry.id}`) : openEditor(suggestionOrigin(s)))}
        onResolve={(status) =>
          void run(() => resolveSuggestion(s.id, status), status === 'ACCEPTED' ? 'Marked done' : 'Suggestion dismissed', 'Couldn’t update the suggestion.')
        }
      />
    );
  }

  if (row.type === 'TICKET_CHANGES') {
    const g = row.payload as TicketChangeGroup;
    return (
      <div className="flex flex-col gap-3">
        <h2 className="text-group font-semibold text-foreground">{g.kind === 'ADDED' ? 'Step added on tickets' : 'Step reworded on tickets'}</h2>
        <p className="text-body break-words text-foreground">{g.label}</p>
        {g.was && <p className="text-caption text-muted-foreground">was: {g.was}</p>}
        <p className="text-caption text-muted-foreground tabular-nums">{g.tickets} tickets</p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await decideTicketChange({ entryId: g.entryId, kind: g.kind, textKey: g.textKey, decision: 'ADDED_TO_DRAFT' });
                navigate(`/knowledge-base/${g.entryId}/edit`);
              } catch (err) {
                showToast(getApiErrorMessage(err, 'Couldn’t save that decision.'), 'error');
                setBusy(false);
              }
            }}
          >
            Add to next version
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => void run(() => decideTicketChange({ entryId: g.entryId, kind: g.kind, textKey: g.textKey, decision: 'IGNORED' }), 'Ignored', 'Couldn’t save that decision.')}
          >
            Ignore
          </Button>
        </div>
      </div>
    );
  }

  if (row.type === 'RECURRING') {
    const group = row.payload as SuggestionGroup;
    return (
      <SuggestionGroupCard
        group={group}
        busy={busy || drafting}
        drafting={drafting}
        onDraft={aiOn ? () => void draft(group.issueIds) : undefined}
        onCreate={() => openEditor(groupOrigin(group))}
        onDismiss={() =>
          void (async () => {
            const ok = await confirm({
              title: `Dismiss these ${group.size} issues?`,
              description: 'They won’t be suggested again. Their tickets stay as they are.',
              confirmText: 'Dismiss',
              tone: 'destructive',
            });
            if (ok) await run(() => dismissGroup(group.issueIds), 'Group dismissed', 'Couldn’t dismiss the group.');
          })()
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-group font-semibold break-words text-foreground">{row.title}</h2>
      <p className="text-body text-foreground">{row.reason}</p>
    </div>
  );
}
