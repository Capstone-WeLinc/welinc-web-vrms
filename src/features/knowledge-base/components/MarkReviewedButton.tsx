import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { confirm } from '../../../components/shared/confirm/confirm';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage, getConflictCode } from '../../../lib/api/errors';
import { markReviewed, type KnowledgeEntryDetail } from '../../../lib/api/knowledgeApi';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Mark reviewed (publishers): clears the warnings only and restarts the rate windows (AC-28). */
export function MarkReviewedButton({ entry, onDone, onStale }: { entry: KnowledgeEntryDetail; onDone: () => void; onStale: () => void }) {
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const warnings = (entry.needsReview ?? []).filter((r) => r.code !== 'UNSAFE');
  const waiting = entry.alsoWaiting;
  if (!entry.needsReview?.length) return null;

  const run = async () => {
    const still = [
      waiting && waiting.unsafeFlags > 0 ? plural(waiting.unsafeFlags, 'unsafe flag', 'unsafe flags') : null,
      waiting && waiting.suggestedChanges > 0 ? plural(waiting.suggestedChanges, 'suggested change', 'suggested changes') : null,
    ].filter(Boolean);
    const ok = await confirm({
      title: `Is “${entry.name}” still correct?`,
      description:
        `${warnings.length > 0 ? `This clears its warnings: ${warnings.map((r) => r.text.toLowerCase()).join(', ')}. ` : 'It has no warnings to clear. '}` +
        `Rates start counting again from today.${still.length > 0 ? ` Still waiting: ${still.join(', ')}.` : ''}`,
      confirmText: 'Still correct',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await markReviewed(entry.id, entry.updatedAt);
      showToast('Marked as reviewed', 'success');
      onDone();
    } catch (err) {
      if (getConflictCode(err) === 'STALE') {
        showToast('Someone else changed this guide. Showing the latest version.', 'error');
        onStale();
      } else {
        showToast(getApiErrorMessage(err, 'Couldn’t mark it as reviewed.'), 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" className="shrink-0" loading={busy} onClick={() => void run()}>
      Still correct
    </Button>
  );
}
