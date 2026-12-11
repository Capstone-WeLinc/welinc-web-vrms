import { useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';
import { WORK_OPTIONS, type FilterOption } from '../lib/filterOptions';
import { hasActiveFilters, peopleCount, SEARCH_MAX_LENGTH, USERS_SEARCH_ID, type UserFilterPatch, type UserListState } from '../lib/userFilters';
import type { WorkState } from '../lib/workload';
import { FilterMenu } from './FilterMenu';

interface UserListFiltersProps {
  state: UserListState;
  searchText: string;
  onSearchTextChange: (text: string) => void;
  onChange: (patch: UserFilterPatch) => void;
  onClear: () => void;
  roleOptions: FilterOption[];
  garageOptions: FilterOption[];
  /** False while the workload hasn't landed: the Work filter can't be used (AC-11). */
  workReady: boolean;
  /** The rows the filters leave, for the live count; null while loading. */
  count: number | null;
}

const workPicked = (state: UserListState) => (state.work === 'all' ? [] : [state.work]);
const toWork = (next: string[]) => (next[0] as WorkState | undefined) ?? 'all';

/** The phone fallback (AC-29): one "Filters" button with a count, opening the lists in a sheet. */
function FiltersSheet({ state, onChange, onClear, roleOptions, garageOptions, workReady }: Omit<UserListFiltersProps, 'searchText' | 'onSearchTextChange' | 'count'>) {
  const [open, setOpen] = useState(false);
  const active = state.tab === 'active';
  const inUse = [state.roles.length > 0, state.garages.length > 0, active && state.work !== 'all'].filter(Boolean).length;
  const group = (title: string, options: FilterOption[], picked: string[], set: (next: string[]) => void, single = false) => (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-label text-muted-foreground">{title}</legend>
      {options.map((option) => {
        const on = picked.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            onClick={() => set(single ? (on ? [] : [option.value]) : on ? picked.filter((v) => v !== option.value) : [...picked, option.value])}
            className={cn(
              'flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'bg-info-bg font-semibold text-primary' : 'text-foreground',
              option.warn && !on && 'text-warning',
            )}
          >
            <span className="min-w-0 truncate">{option.label}</span>
            {option.count !== undefined && <span className="text-caption text-muted-foreground tabular-nums">{option.count}</span>}
          </button>
        );
      })}
    </fieldset>
  );

  return (
    <>
      <Button variant="outline" size="touch" onClick={() => setOpen(true)} className="shrink-0">
        <SlidersHorizontal aria-hidden="true" />
        Filters
        {inUse > 0 && <span className="rounded-md bg-info-bg px-1.5 text-caption text-primary tabular-nums">{inUse}</span>}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-5/6 gap-0 p-0">
          <div className="border-b px-4 py-3 pr-14">
            <SheetTitle className="text-heading">Filters</SheetTitle>
            <SheetDescription className="sr-only">Filter the team by role, garage and work.</SheetDescription>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            {group('Role', roleOptions, state.roles, (roles) => onChange({ roles }))}
            {group('Garage', garageOptions, state.garages, (garages) => onChange({ garages }))}
            {active && workReady && group('Work', WORK_OPTIONS, workPicked(state), (next) => onChange({ work: toWork(next) }), true)}
          </div>
          <div className="flex gap-2 border-t p-4">
            <Button variant="outline" size="touch" className="flex-1" onClick={onClear}>
              Clear all
            </Button>
            <Button size="touch" className="flex-1" onClick={() => setOpen(false)}>
              Show results
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/** Spec 0050, AC-2: Search, Role, Garage and (Active only) Work, with chips, Clear all and a live count. */
export function UserListFilters(props: UserListFiltersProps) {
  const { state, searchText, onSearchTextChange, onChange, onClear, roleOptions, garageOptions, workReady, count } = props;
  const isMobile = useIsMobile();
  const filtered = hasActiveFilters(state);

  const search = (
    <label className="relative block min-w-0 flex-1 md:max-w-70 md:flex-none md:basis-70">
      <span className="sr-only">Search by name or email</span>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={USERS_SEARCH_ID}
        type="search"
        className="h-9 pl-9 max-md:h-11"
        placeholder="Search by name or email"
        maxLength={SEARCH_MAX_LENGTH}
        value={searchText}
        onChange={(e) => onSearchTextChange(e.target.value)}
      />
    </label>
  );

  if (isMobile) {
    return (
      <div role="search" aria-label="Filter users" className="mb-3 flex items-center gap-2">
        {search}
        <FiltersSheet {...props} />
      </div>
    );
  }

  return (
    <div role="search" aria-label="Filter users" className="mb-3 flex flex-wrap items-center gap-2">
      {search}
      <FilterMenu label="Role" options={roleOptions} picked={state.roles} onChange={(roles) => onChange({ roles })} />
      <FilterMenu label="Garage" options={garageOptions} picked={state.garages} onChange={(garages) => onChange({ garages })} />
      {state.tab === 'active' && (
        <FilterMenu
          label="Work"
          options={WORK_OPTIONS}
          picked={workReady ? workPicked(state) : []}
          onChange={(next) => onChange({ work: toWork(next) })}
          single
          disabled={!workReady}
          disabledReason="Work loads with the team's tickets"
        />
      )}
      {filtered && (
        <Button variant="link" size="sm" onClick={onClear}>
          Clear all
        </Button>
      )}
      {count !== null && (
        <span role="status" className="ml-auto text-small whitespace-nowrap text-muted-foreground tabular-nums">
          {peopleCount(count)}
        </span>
      )}
    </div>
  );
}
