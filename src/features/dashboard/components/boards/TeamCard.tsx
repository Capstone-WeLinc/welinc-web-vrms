import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { InitialsTile } from '@/components/ui/initials-tile';
import type { DashboardPerson, DashboardTeam } from '../../../../types/dashboard';
import { mechanicPath } from '../../lib/boardLinks';
import { BoardCard } from './BoardCard';

function stateText(person: DashboardPerson) {
  if (person.state === 'on' && person.onPlate) return `On ${person.onPlate} now${person.more ? `, ${person.more} more` : ''}`;
  if (person.state === 'free') return 'Free';
  return person.trucks === 1 ? '1 truck' : `${person.trucks} trucks`;
}

const ORDER = { on: 0, trucks: 1, free: 2 } as const;

/** AC-18: the garage's people. The server sends them ordered; this keeps on now, trucks, free. */
export function TeamCard({ team, className }: { team: DashboardTeam; className?: string }) {
  const people = [...team.people].sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.name.localeCompare(b.name));
  return (
    <BoardCard label="Team" className={cn('px-4 py-3 md:px-5', className)}>
      <h2 className="text-body font-semibold text-foreground">Team</h2>
      {people.length === 0 ? (
        <p className="text-small text-muted-foreground">No mechanics in this garage yet.</p>
      ) : (
        <ul className="mt-1 grid min-h-0 grid-cols-2 gap-x-3 gap-y-1 overflow-y-auto sm:grid-cols-3 xl:grid-cols-5">
          {people.map((person) => (
            <li key={person.userId} className="min-w-0">
              <Link to={mechanicPath(person.mechanicId)} className="flex items-center gap-2 rounded-md p-1 hover:bg-accent">
                <InitialsTile name={person.name} />
                <span className="min-w-0">
                  <span className="block truncate text-small font-semibold text-foreground">
                    {person.you ? 'You' : person.name}
                    {person.fromGarage && <span className="font-normal text-muted-foreground"> from {person.fromGarage}</span>}
                  </span>
                  <span className={cn('block truncate text-caption', person.state === 'free' ? 'font-semibold text-success' : 'text-muted-foreground')}>
                    {stateText(person)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BoardCard>
  );
}
