import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { DashboardGarageParts } from '../../../../types/dashboard';
import { STATUS_PART_PATHS } from '../../lib/boardLinks';
import { BoardCard } from './BoardCard';

type Part = keyof DashboardGarageParts;

const PARTS: { key: Part; label: string; fill: string }[] = [
  { key: 'noMechanic', label: 'No mechanic', fill: 'bg-chart-1/25' },
  { key: 'notStarted', label: 'Not started', fill: 'bg-chart-1/25' },
  { key: 'inRepair', label: 'In repair', fill: 'bg-chart-1/70' },
  { key: 'onHold', label: 'On hold', fill: 'bg-chart-1/45' },
  { key: 'signoff', label: 'To sign off', fill: 'bg-chart-2' },
  { key: 'outside', label: 'Outside shops', fill: 'bg-chart-5/60' },
];

/** AC-16: the garage's open trucks by status; the parts this viewer acts on are plum. */
export function StandCard({ parts, yours, className }: { parts: DashboardGarageParts; yours: Part[]; className?: string }) {
  const fillOf = (part: (typeof PARTS)[number]) => (yours.includes(part.key) ? 'bg-chart-3' : part.fill);
  return (
    <BoardCard label="Where they stand" className={cn('gap-2 px-4 py-3 md:gap-2 md:px-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-body font-semibold text-foreground">Where they stand</h2>
        {yours.length > 0 && (
          <p className="flex items-center gap-1.5 text-caption text-muted-strong">
            <span aria-hidden="true" className="size-3 rounded-sm bg-chart-3" />
            Next step is yours
          </p>
        )}
      </div>
      <div aria-hidden="true" className="flex h-6 gap-0.5 overflow-hidden rounded-md">
        {PARTS.filter((part) => parts[part.key] > 0).map((part) => (
          <span key={part.key} className={fillOf(part)} style={{ flex: `${parts[part.key]} 1 0` }} />
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-x-2 gap-y-1 lg:grid-cols-6">
        {PARTS.map((part) => (
          <li key={part.key}>
            <Link to={STATUS_PART_PATHS[part.key]} className="block rounded-md hover:bg-accent">
              <span className="flex items-center gap-1.5 text-body font-semibold text-foreground tabular-nums">
                <span aria-hidden="true" className={cn('size-3 rounded-sm', fillOf(part))} />
                {parts[part.key]}
              </span>
              <span className="block text-caption text-muted-strong">{part.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </BoardCard>
  );
}
