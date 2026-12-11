import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { PlateText } from '../../../../components/shared/PlateText';
import type { DashboardNeedRow, DashboardNeedYou } from '../../../../types/dashboard';
import { ageLabel } from '../../lib/boardFormat';
import { needRowPath } from '../../lib/boardLinks';
import { BoardCard } from './BoardCard';

function Row({ row, now, showGarage }: { row: DashboardNeedRow; now: number; showGarage: boolean }) {
  const age = ageLabel(row.since, now);
  return (
    <li className="border-b border-divider last:border-b-0">
      <Link to={needRowPath(row)} className="block px-4 py-2 hover:bg-accent focus-visible:-outline-offset-2 md:px-5">
        <span className="flex items-baseline gap-2">
          <PlateText plate={row.plate} />
          {showGarage && <span className="truncate text-caption text-muted-foreground">{row.garageName}</span>}
          {/* Spec 0049, AC-21: a hold to confirm past tickets.hold_confirm_hours turns amber */}
          <span
            className={cn(
              'ml-auto shrink-0 text-caption tabular-nums',
              age.old ? 'font-semibold text-destructive' : row.amber ? 'font-semibold text-warning' : 'text-muted-foreground',
            )}
          >
            {age.text}
          </span>
        </span>
        <span className="block text-caption text-muted-strong">{row.text}</span>
      </Link>
    </li>
  );
}

/** AC-12 to AC-14: everything waiting on this person, oldest first, scrolling inside the card. */
export function NeedYouCard({ needs, now, showGarage, className }: { needs: DashboardNeedYou; now: number; showGarage: boolean; className?: string }) {
  if (needs.total === 0) {
    return (
      <BoardCard label="Needs you" className={cn('items-center justify-center p-6 text-center', className)}>
        <p className="text-subheading font-semibold text-foreground">Nothing needs you right now.</p>
      </BoardCard>
    );
  }
  return (
    <BoardCard label="Needs you" className={className}>
      <h2 className="flex items-baseline gap-2 border-b border-divider px-4 py-3 text-body font-semibold text-foreground md:px-5">
        <span className="text-title font-semibold text-destructive tabular-nums">{needs.total}</span>
        {needs.total === 1 ? 'needs you' : 'need you'}
      </h2>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {needs.rows.map((row) => (
          <Row key={`${row.kind}-${row.ticketId ?? row.referralId}`} row={row} now={now} showGarage={showGarage} />
        ))}
      </ul>
    </BoardCard>
  );
}
