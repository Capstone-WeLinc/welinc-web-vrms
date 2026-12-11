import { cn } from '@/lib/utils';
import { garageText, isNoGarage, type GarageView } from '../lib/personGarages';

/** Spec 0050, AC-3: the Garage rule's text on one line; "No garage" in the warning color, a dash until it is known. */
export function UserGaragesCell({ view }: { view: GarageView }) {
  const text = garageText(view);
  if (text === null)
    return (
      <span className="text-muted-foreground">
        <span aria-hidden="true">—</span>
        <span className="sr-only">Loading</span>
      </span>
    );
  return (
    <span title={text} className={cn('block truncate', isNoGarage(view) && 'text-warning')}>
      {text}
    </span>
  );
}
