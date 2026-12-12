import { useState } from 'react';
import { AlertTriangle, Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { countText } from '../../../components/layout/navItems';
import { FilterSelect } from '../../../components/shared/FilterSelect';
import { RemovableChips } from '../../../components/shared/RemovableChips';
import { statusLabel } from '../../../components/shared/statusLabels';
import { Combobox } from '@/components/ui/combobox';
import { matchMechanicOptions, type MechanicFilterOption } from '../lib/mechanicFilter';
import {
  activeFilterCount,
  linkFilterChips,
  OPEN_STATUS_FILTERS,
  SEARCH_MAX_LENGTH,
  type OpenStatusFilter,
  type RepairListFilterValues,
} from '../lib/repairListFilters';

type Choice = { value: string; label: string };

interface RepairListFiltersProps {
  value: RepairListFilterValues;
  searchText: string;
  /** Admins only, "All" first (`mechanicFilterOptions`); null hides the Mechanic filter. */
  mechanics: MechanicFilterOption[] | null;
  onSearchTextChange: (text: string) => void;
  onChange: (patch: Partial<RepairListFilterValues>) => void;
  /** The Sort select (`sortOptions`), kept in the URL beside the filters. */
  sort: { value: string; options: Choice[] };
  onSortChange: (value: string) => void;
  /** How many tickets the Overdue button leaves; null until known. */
  overdueCount: number | null;
  /** Clear all in the phone sheet. */
  onClear: () => void;
}

/** One tap row group in the phone sheet: a single pick, no dropdown inside a sheet. */
function ChoiceGroup({ title, choices, picked, onPick }: { title: string; choices: Choice[]; picked: string; onPick: (value: string) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-label text-muted-foreground">{title}</legend>
      {choices.map((choice) => {
        const on = choice.value === picked;
        return (
          <button
            key={choice.value}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(choice.value)}
            className={cn(
              'flex min-h-11 items-center rounded-lg px-3 text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'bg-info-bg font-semibold text-primary' : 'text-foreground',
            )}
          >
            <span className="min-w-0 truncate">{choice.label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}

/** A switch with its label, in the phone sheet. */
function SwitchRow({ id, checked, label, onCheckedChange }: { id: string; checked: boolean; label: string; onCheckedChange: (on: boolean) => void }) {
  return (
    <div className="flex min-h-10 items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="text-body font-medium text-foreground">
        {label}
      </Label>
    </div>
  );
}

const statusChoices: Choice[] = [{ value: 'all', label: 'All' }, ...OPEN_STATUS_FILTERS.map((status) => ({ value: status, label: statusLabel(status) }))];

/**
 * The phone sheet's Mechanic group (Samuel, Dec 2026: searchable): a search field over tap rows,
 * with the picked garage's mechanics first under their heading. "All" always stays.
 */
function MechanicChoices({ options, picked, onPick }: { options: MechanicFilterOption[]; picked: string; onPick: (value: string) => void }) {
  const [query, setQuery] = useState('');
  const shown = matchMechanicOptions(options, query);
  const headings = new Set<string>();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-label text-muted-foreground">Mechanic</legend>
      <div className="relative mb-1">
        <Label htmlFor="repairs-mechanic-search" className="sr-only">
          Search mechanics
        </Label>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="repairs-mechanic-search"
          type="search"
          className="h-11 pl-9 text-base-input"
          placeholder="Search mechanics"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // The group sits low in the sheet: bring the field and its matches above the keyboard
          onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'start' })}
        />
      </div>
      {shown.map((option) => {
        const on = option.value === picked;
        const heading = option.group && !headings.has(option.group) ? option.group : null;
        if (heading) headings.add(heading);
        return (
          <div key={option.value} className="flex flex-col">
            {heading && <span className="mt-2 mb-1 px-3 text-caption text-muted-foreground">{heading}</span>}
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onPick(option.value)}
              className={cn(
                'flex min-h-11 flex-col justify-center rounded-lg px-3 py-1 text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring',
                on ? 'bg-info-bg font-semibold text-primary' : 'text-foreground',
              )}
            >
              <span className="min-w-0 truncate">{option.label}</span>
              {option.subtitle && <span className="min-w-0 truncate text-caption font-normal text-muted-foreground">{option.subtitle}</span>}
            </button>
          </div>
        );
      })}
      {shown.length === 1 && query.trim() && <p className="px-3 py-2 text-small text-muted-foreground">No mechanic matches “{query.trim()}”.</p>}
    </fieldset>
  );
}

/**
 * design.md "Filters on phones": search stays visible and the other filters fold into one
 * Filters button with a count, so the first ticket shows in the first screen.
 */
function FiltersSheet({ value, mechanics, sort, onSortChange, onChange, onClear }: Omit<RepairListFiltersProps, 'searchText' | 'onSearchTextChange' | 'overdueCount'>) {
  const [open, setOpen] = useState(false);
  const inUse = activeFilterCount(value);
  return (
    <>
      <Button variant="outline" size="touch" onClick={() => setOpen(true)} className="shrink-0">
        <SlidersHorizontal aria-hidden="true" />
        Filters
        {inUse > 0 && (
          <>
            <span aria-hidden="true" className="rounded-md bg-info-bg px-1.5 text-caption text-primary tabular-nums">
              {inUse}
            </span>
            <span className="sr-only">, {inUse} on</span>
          </>
        )}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-5/6 gap-0 p-0">
          <div className="border-b px-4 py-3 pr-14">
            <SheetTitle className="text-heading">Filters</SheetTitle>
            <SheetDescription className="sr-only">Filter repair tickets by status{mechanics ? ', mechanic' : ''} and due date.</SheetDescription>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">
            <ChoiceGroup title="Status" choices={statusChoices} picked={value.status} onPick={(status) => onChange({ status: status as OpenStatusFilter })} />
            <SwitchRow id="repairs-overdue-sheet" checked={value.overdue} label="Overdue only" onCheckedChange={(overdue) => onChange({ overdue })} />
            <ChoiceGroup title="Sort" choices={sort.options} picked={sort.value} onPick={onSortChange} />
            {mechanics && <MechanicChoices options={mechanics} picked={value.mechanicId} onPick={(mechanicId) => onChange({ mechanicId })} />}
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

function SearchField({ searchText, onSearchTextChange }: { searchText: string; onSearchTextChange: (text: string) => void }) {
  return (
    <div className="relative col-span-2 min-w-0 flex-1 lg:min-w-48">
      <Label htmlFor="repairs-search" className="sr-only">
        Search
      </Label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id="repairs-search"
        type="search"
        className="pl-9 max-md:h-11"
        placeholder="Plate, ticket ID or driver"
        maxLength={SEARCH_MAX_LENGTH}
        value={searchText}
        onChange={(e) => onSearchTextChange(e.target.value)}
      />
    </div>
  );
}

export function RepairListFilters(props: RepairListFiltersProps) {
  const { value, searchText, mechanics, sort, onSortChange, overdueCount, onSearchTextChange, onChange } = props;
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div role="search" aria-label="Filter repair tickets" className="mb-4 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <SearchField searchText={searchText} onSearchTextChange={onSearchTextChange} />
          <FiltersSheet {...props} />
        </div>
        <LinkFilterChips value={value} onChange={onChange} />
      </div>
    );
  }

  return (
    <div role="search" aria-label="Filter repair tickets" className="mb-4 grid grid-cols-2 gap-2.5 lg:flex lg:flex-wrap lg:items-center">
      <SearchField searchText={searchText} onSearchTextChange={onSearchTextChange} />
      <FilterSelect label="Status" className="lg:w-44" value={value.status} options={statusChoices} onValueChange={(status) => onChange({ status: status as OpenStatusFilter })} />
      {mechanics && (
        <MechanicFilter options={mechanics} value={value.mechanicId} onChange={(mechanicId) => onChange({ mechanicId })} />
      )}
      <FilterSelect label="Sort" className="lg:w-48" value={sort.value} options={sort.options} onValueChange={onSortChange} />
      <OverdueButton on={value.overdue} count={overdueCount} onToggle={() => onChange({ overdue: !value.overdue })} />
      <LinkFilterChips value={value} onChange={onChange} className="col-span-2 lg:basis-full" />
    </div>
  );
}

/** Samuel, Dec 2026: a long list of names, so type to find one (the kit's cmdk Combobox). */
function MechanicFilter({ options, value, onChange }: { options: MechanicFilterOption[]; value: string; onChange: (value: string) => void }) {
  const picked = options.find((option) => option.value === value)?.label ?? 'All';
  return (
    <div className="min-w-0">
      <Combobox
        aria-label={`Mechanic: ${picked}`}
        triggerPrefix="Mechanic"
        className="lg:w-48"
        contentClassName="min-w-72"
        options={options}
        value={value}
        onValueChange={onChange}
        searchPlaceholder="Search mechanics"
        emptyText="No mechanic matches."
      />
    </div>
  );
}

/** A filter with its count, not a setting: pressed, it turns red and the list holds only late tickets. */
function OverdueButton({ on, count, onToggle }: { on: boolean; count: number | null; onToggle: () => void }) {
  return (
    <Button
      variant="outline"
      aria-pressed={on}
      onClick={onToggle}
      className={cn('justify-self-start', on && 'border-destructive bg-error-bg text-destructive hover:bg-error-bg hover:text-destructive')}
    >
      <AlertTriangle aria-hidden="true" className="text-destructive" />
      Overdue
      {count !== null && <span className={cn('tabular-nums', count > 0 || on ? 'text-destructive' : 'font-medium text-muted-foreground')}>{countText(count)}</span>}
    </Button>
  );
}

/**
 * Spec 0047 and spec 0029 AC-35: filters only a link sets (a dashboard bar part, the VMMS removed
 * trucks card) show as chips under the search, each removable (ticket list QA, Dec 2026).
 */
function LinkFilterChips({ value, onChange, className }: Pick<RepairListFiltersProps, 'value' | 'onChange'> & { className?: string }) {
  const chips = linkFilterChips(value).map((chip) => ({ id: chip.id, label: chip.label, onRemove: () => onChange(chip.patch) }));
  return <RemovableChips chips={chips} className={className} />;
}
