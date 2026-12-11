import { useId, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InitialsTile } from '@/components/ui/initials-tile';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { BadgePill } from '../../../../components/shared/BadgePill';
import type { MechanicOpenTicket, MechanicOption } from '../../../../lib/api/vrmsConfigApi';
import { pickerGroups } from '../../lib/ticketRows';
import { openCountText } from '../../lib/workCopy';
import { WORK_LABELS, WORK_STATE_CLASSES } from '../../lib/workload';

interface MechanicPickerProps {
  /** null while /vrms/mechanics/available loads. */
  mechanics: MechanicOption[] | null;
  loadFailed: boolean;
  onRetry: () => void;
  ticket: Pick<MechanicOpenTicket, 'mechanics' | 'garageId' | 'garageName'>;
  pickedId: string | null;
  onPick: (mechanic: MechanicOption) => void;
  disabled?: boolean;
}

/**
 * Spec 0050, AC-16: search, then the ticket's garage first (free before occupied), then other
 * garages, each row with its open count and pill. A radio group, so arrow keys move the pick.
 */
export function MechanicPicker({ mechanics, loadFailed, onRetry, ticket, pickedId, onPick, disabled = false }: MechanicPickerProps) {
  const [query, setQuery] = useState('');
  const name = useId();
  const groups = mechanics ? pickerGroups(mechanics, ticket, query) : [];

  return (
    <div className="flex flex-col gap-3">
      <label className="relative block">
        <span className="sr-only">Search mechanics by name or email</span>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or email"
          maxLength={100}
          className="h-10 w-full rounded-lg border border-input bg-card pr-3 pl-9 text-body outline-none placeholder:text-muted-foreground focus:border-2 focus:border-primary focus:pl-8.75 max-md:h-11 max-md:text-base-input"
        />
      </label>

      {loadFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-body">
          Couldn’t load mechanics.
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
      {!mechanics && !loadFailed && (
        <div aria-busy="true" aria-label="Loading mechanics" className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      )}
      {mechanics && groups.length === 0 && (
        <p role="status" className="text-body text-muted-foreground">
          {query ? 'No mechanic matches.' : 'No other mechanic is available for this ticket.'}
        </p>
      )}

      <div role="radiogroup" aria-label="New mechanic" className="flex flex-col gap-3">
        {groups.map((group) => (
          <div key={group.key} role="group" aria-label={group.label} className="flex flex-col">
            <p aria-hidden="true" className="px-4 pb-1 text-caption font-semibold text-muted-foreground">
              {group.label}
            </p>
            <div className="flex flex-col divide-y divide-divider border-y">
              {group.mechanics.map((m) => {
                const on = m.id === pickedId;
                const state = m.busy ? 'occupied' : 'free';
                const sub = [group.key === 'other' ? m.garage?.name : null, m.openCount === null ? null : openCountText(m.openCount)].filter(Boolean).join(' · ');
                return (
                  <label
                    key={m.id}
                    className={cn(
                      'flex min-h-13 cursor-pointer items-center gap-3 border-l-2 border-transparent px-4 py-2 has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-inset',
                      on ? 'border-l-primary bg-info-bg/50' : 'hover:bg-muted/50',
                      disabled && 'pointer-events-none opacity-60',
                    )}
                  >
                    <input
                      type="radio"
                      name={name}
                      value={m.id}
                      checked={on}
                      disabled={disabled}
                      onChange={() => onPick(m)}
                      className="size-4.5 shrink-0 accent-primary"
                    />
                    <InitialsTile name={m.name} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body font-semibold text-foreground">{m.name}</span>
                      {m.email && <span className="truncate text-caption text-muted-foreground">{m.email}</span>}
                      {sub && <span className="truncate text-small text-muted-foreground">{sub}</span>}
                    </span>
                    <BadgePill className={WORK_STATE_CLASSES[state]}>{WORK_LABELS[state]}</BadgePill>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
