import { useNavigate } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useGaragePicker } from '../../../garages/useGaragePicker';
import type { DashboardGarageRow, DashboardPulseStatus } from '../../../../types/dashboard';
import { ageLabel } from '../../lib/boardFormat';
import { GARAGE_PART_PATHS } from '../../lib/boardLinks';
import { BoardCard } from './BoardCard';

type Part = keyof DashboardGarageRow['parts'];

const PARTS: { key: Part; label: string; fill: string }[] = [
  { key: 'late', label: 'Late', fill: 'bg-destructive text-destructive-foreground' },
  { key: 'waiting', label: 'Waiting', fill: 'bg-chart-1/30' },
  { key: 'working', label: 'Being worked on', fill: 'bg-chart-1' },
  { key: 'signoff', label: 'To sign off', fill: 'bg-chart-2' },
];

const STATUS_LABELS: Record<DashboardPulseStatus, string> = {
  OPEN: 'No mechanic',
  ASSIGNED: 'Not started',
  IN_PROGRESS: 'In repair',
  ON_HOLD: 'On hold',
  FOR_VERIFICATION: 'To sign off',
  OUTSOURCED: 'Outside shops',
};

function partDetail(garage: DashboardGarageRow, part: Part, now: number) {
  // The sign off part is one status, so only its oldest wait adds anything
  if (part === 'signoff') return garage.oldestSignoffAt ? [`oldest ${ageLabel(garage.oldestSignoffAt, now).text}`] : [];
  return (Object.entries(garage.breakdown[part]) as [DashboardPulseStatus, number][])
    .filter(([, count]) => count > 0)
    .map(([status, count]) => `${STATUS_LABELS[status]} ${count}`);
}

const total = (garage: DashboardGarageRow) => PARTS.reduce((sum, part) => sum + garage.parts[part.key], 0);

/** AC-15: one bar per garage on one scale, each open truck counted once. */
export function GarageBarsCard({ total: trucks, garages, now, className }: { total: number; garages: DashboardGarageRow[]; now: number; className?: string }) {
  const navigate = useNavigate();
  const { setGarage } = useGaragePicker();
  const max = Math.max(1, ...garages.map(total));

  // The list follows the top bar's pick, so opening a garage's part picks that garage
  const open = (garageId: string, path: string) => {
    setGarage(garageId);
    navigate(path);
  };

  return (
    <BoardCard label="Trucks in repair by garage" className={cn('px-4 pt-4 pb-2 md:px-5', className)}>
      <h2 className="flex items-baseline gap-2 text-body font-semibold text-foreground">
        <span className="text-display font-semibold tabular-nums">{trucks}</span>
        {trucks === 1 ? 'truck in repair' : 'trucks in repair'}
      </h2>
      <ul aria-hidden="true" className="mt-2 mb-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-strong">
        {PARTS.map((part) => (
          <li key={part.key} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded-sm', part.fill)} />
            {part.label}
          </li>
        ))}
      </ul>
      <ul className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {garages.map((garage) => {
          const count = total(garage);
          return (
            <li
              key={garage.id}
              className="flex flex-1 flex-wrap content-center items-center gap-x-3 gap-y-1.5 border-t border-divider py-2 sm:flex-nowrap"
            >
              <div className="flex-1 sm:w-28 sm:flex-none">
                <p className="text-body font-semibold text-foreground">{garage.name}</p>
                <p className="text-caption text-muted-foreground tabular-nums">
                  {garage.free ? `${garage.free} of ${garage.size} free` : 'Nobody free'}
                </p>
              </div>
              <p className="w-10 shrink-0 text-right text-subheading font-semibold text-foreground tabular-nums">{count}</p>
              <div className="w-full min-w-0 sm:w-auto sm:flex-1">
                {count === 0 ? (
                  <p className="text-small text-muted-foreground">Nothing open</p>
                ) : (
                  // The width is the garage's share of the fullest one, so all bars read on one scale
                  <div className="flex h-9 min-w-16 gap-0.5 overflow-hidden rounded-md lg:h-11" style={{ width: `${(count / max) * 100}%` }}>
                    {PARTS.filter((part) => garage.parts[part.key] > 0).map((part) => {
                      const value = garage.parts[part.key];
                      const detail = partDetail(garage, part.key, now);
                      return (
                        <Tooltip key={part.key}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={() => open(garage.id, GARAGE_PART_PATHS[part.key])}
                              aria-label={`${garage.name}, ${part.label}, ${value}. Open list`}
                              className={cn(
                                'min-w-0 cursor-pointer overflow-hidden text-left text-small font-semibold whitespace-nowrap tabular-nums focus-visible:-outline-offset-2',
                                part.fill,
                                // Late is never squeezed out: its label always fits
                                part.key === 'late' && 'min-w-16 shrink-0 px-2.5',
                              )}
                              style={{ flex: `${value} 1 0` }}
                            >
                              {part.key === 'late' ? `${value} late` : ''}
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p className="font-semibold">{`${garage.name}, ${part.label.toLowerCase()}: ${value}`}</p>
                            {detail.map((line) => (
                              <p key={line}>{line}</p>
                            ))}
                          </TooltipContent>
                        </Tooltip>
                      );
                    })}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </BoardCard>
  );
}
