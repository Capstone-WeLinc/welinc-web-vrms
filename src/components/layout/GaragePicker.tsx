import { MapPin } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGaragePicker, useLegacyGarageLink } from '../../features/garages/useGaragePicker';

const ALL = '__all';

/**
 * Spec 0046, AC-11: the garage picker in the top bar, for people with `ticket.view_all`. One
 * garage reads as plain text; several get the menu with the default first. It drives the lists
 * and counts (AC-12), never the ticket page.
 */
export function GaragePicker() {
  const picker = useGaragePicker();
  useLegacyGarageLink();
  if (!picker.canPick) return null;

  if (picker.mode === 'single') {
    return (
      <span className="flex max-w-40 items-center gap-1.5 px-2 text-small font-medium text-muted-strong" title="Your garage">
        <MapPin aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">{picker.label}</span>
      </span>
    );
  }

  return (
    <Select value={picker.garageId ?? ALL} onValueChange={(value) => picker.setGarage(value === ALL ? null : value)}>
      <SelectTrigger aria-label="Garage" className="h-10 w-auto max-w-44 gap-1.5 rounded-full text-small font-medium sm:max-w-56 max-sm:max-w-36">
        <MapPin aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value={ALL}>{picker.defaultLabel}</SelectItem>
        {picker.garages.map((garage) => (
          <SelectItem key={garage.id} value={garage.id}>
            {garage.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
