import { BadgePill } from './BadgePill';
import { PRIORITY_MAP } from './priorityStyles';

interface PriorityBadgeProps {
  /** A PriorityLevel from src/types. */
  priority: string;
  /** Says "High priority" where no label or column beside it does. */
  standalone?: boolean;
}

/** Priority as words: only Critical is a pill, so a priority never reads as a status. */
export function PriorityBadge({ priority, standalone = false }: PriorityBadgeProps) {
  const meta = PRIORITY_MAP[priority] ?? { label: priority, className: 'text-muted-foreground' };
  if (priority === 'CRITICAL') return <BadgePill className={meta.className}>{meta.label}</BadgePill>;
  return <span className={meta.className}>{standalone ? `${meta.label} priority` : meta.label}</span>;
}
