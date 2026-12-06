import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PencilLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirm } from '../../../components/shared/confirm/confirm';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { discardDraft, type KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';
import { useAuthStore } from '../../../store/authStore';
import { useCan } from '../../../lib/permissions/usePermissions';
import { formatRelativeTime } from '../../../lib/utils/format';

/** "v4 draft. Last saved by Ana Reyes, 2 hours ago", with Continue and Discard draft for publishers and whoever started it (AC-25). */
export function DraftBanner({ entry, onDiscarded }: { entry: KnowledgeEntryDetail; onDiscarded: () => void }) {
  const { showToast } = useToast();
  const canPublish = useCan('knowledge.publish');
  const userId = useAuthStore((state) => state.user?.id);
  const [busy, setBusy] = useState(false);
  const draft = entry.draft;
  if (!draft || entry.version == null) return null;

  const discard = async () => {
    const ok = await confirm({
      title: 'Discard this draft?',
      description: `The changes for v${entry.version! + 1} are lost. The live guide stays as it is.`,
      confirmText: 'Discard draft',
      tone: 'destructive',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await discardDraft(entry.id);
      showToast('Draft discarded', 'success');
      onDiscarded();
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t discard the draft.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Draft" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-info-bg px-4 py-3">
      <PencilLine aria-hidden="true" className="size-4 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-body text-foreground">
        <span className="font-semibold tabular-nums">v{entry.version + 1} draft</span>. Last saved by {draft.updatedByName ?? draft.updatedByEmail},{' '}
        {formatRelativeTime(draft.updatedAt)}
      </p>
      <Button asChild variant="outline" size="sm">
        <Link to={`/knowledge-base/${entry.id}/edit`}>Continue</Link>
      </Button>
      {(canPublish || (draft.authorId != null && draft.authorId === userId)) && (
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void discard()}>
          Discard draft
        </Button>
      )}
    </section>
  );
}
