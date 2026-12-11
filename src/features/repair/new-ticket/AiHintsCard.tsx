import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GuideButton } from './GuideButton';
import type { AiHelp } from './logic';
import type { GuideMatchItem } from './types';

interface AiHintsCardProps {
  help: AiHelp;
  usedGuideId: string | undefined;
  onUse: (guide: GuideMatchItem) => void;
}

/** Spec 0042, AC-15 and AC-16: what the AI makes of the typed issue. It never blocks Create. */
export function AiHintsCard({ help, usedGuideId, onUse }: AiHintsCardProps) {
  return (
    <section aria-live="polite" className="flex flex-col gap-2 border-t border-border pt-3">
      <div className="flex items-center gap-1.5 text-small font-semibold text-foreground">
        <Sparkles aria-hidden="true" className="size-4 text-muted-foreground" />
        <span>AI suggestions</span>
      </div>
      {help.alreadyListed.map((number) => (
        <p key={number} className="text-caption text-warning">
          Already listed: issue {number}
        </p>
      ))}
      {help.repeat.map((hint) => (
        <p key={`${hint.ticketId}-${hint.issue}`} className="text-caption text-warning">
          Repeat repair: same fix closed{' '}
          {hint.daysAgo === 0 ? 'today' : `${hint.daysAgo} ${hint.daysAgo === 1 ? 'day' : 'days'} ago`} on{' '}
          {/* A new tab keeps the half done form on screen */}
          <Link
            to={`/repairs/${hint.ticketId}`}
            target="_blank"
            className="font-mono font-medium whitespace-nowrap text-primary underline-offset-2 hover:underline"
          >
            {hint.repairNumber}
          </Link>
        </p>
      ))}
      {help.guides.map((guide) => (
        <GuideButton
          key={guide.id}
          guide={guide}
          used={usedGuideId === guide.id}
          score={guide.match == null ? null : `${guide.match}% match`}
          onUse={() => onUse(guide)}
        />
      ))}
    </section>
  );
}
