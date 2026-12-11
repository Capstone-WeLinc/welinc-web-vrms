import { MapPin } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { usePermissions } from '@/lib/permissions/usePermissions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { hidesGaragePicker, readOnlyGarageLabel } from '../../features/garages/pickerLogic';
import { useGaragePicker, useLegacyGarageLink } from '../../features/garages/useGaragePicker';

const ALL = '__all';

/**
 * Spec 0046, AC-11: the garage picker in the top bar, for people with `ticket.view_all`. One
 * garage reads as plain text; several get the menu with the default first. It drives the lists
 * and counts (AC-12), never the ticket page.
 * QA: the top bar picks where you work. Pages with their own garage filter (audit log, analytics,
 * reports) show no picker; everywhere else someone who can't pick still sees their garage as text.
 */
export function GaragePicker() {
  const picker = useGaragePicker();
  const { garages: mine } = usePermissions();
  const { pathname } = useLocation();
  useLegacyGarageLink();
  if (hidesGaragePicker(pathname)) return null;

  const readOnly = picker.mode === 'single' ? picker.label : !picker.canPick ? readOnlyGarageLabel(mine) : null;
  if (readOnly) {
    return (
      <span className="flex max-w-40 items-center gap-1.5 px-2 text-small font-medium text-muted-strong" title={`Your garage: ${readOnly}`}>
        <MapPin aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">{readOnly}</span>
      </span>
    );
  }
  if (!picker.canPick) return null;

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
