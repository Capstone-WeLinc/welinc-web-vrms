import { MapPin } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import type { GarageFilterChoices } from './useGarageFilter';

const ALL = '__all';

/**
 * A page's own garage filter (audit log, reports): it picks what you look at, while the top bar
 * picks where you work. Nothing shows when there is only one garage to look at.
 */
export function GarageFilter({
  choices,
  value,
  onChange,
  className,
}: {
  choices: GarageFilterChoices;
  value: string | undefined;
  onChange: (garageId: string | undefined) => void;
  className?: string;
}) {
  if (!choices.show) return null;
  return (
    <Select value={value ?? ALL} onValueChange={(next) => onChange(next === ALL ? undefined : next)}>
      <SelectTrigger
        aria-label="Garage"
        className={cn('h-10 w-auto max-w-56 gap-2 rounded-lg text-body font-medium', value && 'bg-info-bg font-semibold text-primary', className)}
      >
        <MapPin aria-hidden="true" className="size-4 shrink-0" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{choices.defaultLabel}</SelectItem>
        {choices.garages.map((garage) => (
          <SelectItem key={garage.id} value={garage.id}>
            {garage.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
