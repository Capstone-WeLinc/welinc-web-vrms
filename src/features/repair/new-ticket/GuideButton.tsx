import { BookOpen, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatHours } from '@/lib/utils/format';
import type { GuideMatchItem } from './types';

interface GuideButtonProps {
  guide: GuideMatchItem;
  used: boolean;
  /** The line's strong figure above Use, such as "86% match". */
  score: string | null;
  onUse: () => void;
}

/** One guide in step 2's side panel: tap to use it. */
export function GuideButton({ guide, used, score, onUse }: GuideButtonProps) {
  return (
    <button
      type="button"
      onClick={onUse}
      className={cn(
        'flex w-full items-start gap-2.5 rounded-lg border p-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
        used ? 'border-success bg-success-bg' : 'border-border bg-card hover:bg-accent',
      )}
    >
      <BookOpen aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block text-small font-semibold text-foreground">{guide.name}</span>
        <span className="block text-caption text-muted-foreground">
          {guide.categoryName}
          {guide.hours ? `, about ${formatHours(guide.hours)}` : ''}
        </span>
      </span>
      {used ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-caption font-semibold text-success">
          <Check aria-hidden="true" className="size-3.5" />
          Used
        </span>
      ) : (
        <span className="flex shrink-0 flex-col items-end text-caption tabular-nums">
          {score && <strong className="font-semibold text-muted-strong">{score}</strong>}
          <span className="font-semibold text-primary">Use</span>
        </span>
      )}
    </button>
  );
}
