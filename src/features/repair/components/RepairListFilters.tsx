import { useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/useIsMobile';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { statusLabel } from '../../../components/shared/statusLabels';
import type { MechanicOption } from '../../../lib/api/vrmsConfigApi';
import {
  activeFilterCount,
  OPEN_STATUS_FILTERS,
  STAGE_LABELS,
  SEARCH_MAX_LENGTH,
  type OpenStatusFilter,
  type RepairListFilterValues,
} from '../lib/repairListFilters';

interface RepairListFiltersProps {
  value: RepairListFilterValues;
  searchText: string;
  /** Admins only; null hides the Mechanic filter. */
  mechanics: MechanicOption[] | null;
  onSearchTextChange: (text: string) => void;
  onChange: (patch: Partial<RepairListFilterValues>) => void;
  /** Clear all in the phone sheet. */
  onClear: () => void;
}

const LABEL = 'text-label text-muted-foreground';

type Choice = { value: string; label: string };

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

/** A switch with its label, shared by the desktop row and the phone sheet. */
function SwitchRow({ id, checked, label, onCheckedChange }: { id: string; checked: boolean; label: string; onCheckedChange: (on: boolean) => void }) {
  return (
    <div className="flex min-h-10 items-center gap-2 sm:self-end">
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
      <Label htmlFor={id} className="text-body font-medium text-foreground">
        {label}
      </Label>
    </div>
  );
}

const statusChoices: Choice[] = [{ value: 'all', label: 'All open' }, ...OPEN_STATUS_FILTERS.map((status) => ({ value: status, label: statusLabel(status) }))];

/**
 * design.md "Filters on phones": search stays visible and the other filters fold into one
 * Filters button with a count, so the first ticket shows in the first screen.
 */
function FiltersSheet({ value, mechanics, onChange, onClear }: Omit<RepairListFiltersProps, 'searchText' | 'onSearchTextChange'>) {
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
            {value.stage && <SwitchRow id="repairs-stage-sheet" checked label={STAGE_LABELS[value.stage]} onCheckedChange={() => onChange({ stage: null })} />}
            {value.truckRemoved && (
              <SwitchRow id="repairs-truck-removed-sheet" checked label="Truck removed in VMMS only" onCheckedChange={(truckRemoved) => onChange({ truckRemoved })} />
            )}
            {mechanics && (
              <ChoiceGroup
                title="Mechanic"
                choices={[{ value: 'all', label: 'All mechanics' }, ...mechanics.map((mechanic) => ({ value: mechanic.id, label: mechanic.name }))]}
                picked={value.mechanicId}
                onPick={(mechanicId) => onChange({ mechanicId })}
              />
            )}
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

function SearchField({ searchText, onSearchTextChange, labelled }: { searchText: string; onSearchTextChange: (text: string) => void; labelled: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:col-span-2 lg:min-w-64">
      <Label htmlFor="repairs-search" className={labelled ? LABEL : 'sr-only'}>
        Search
      </Label>
      <div className="relative">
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
    </div>
  );
}

export function RepairListFilters(props: RepairListFiltersProps) {
  const { value, searchText, mechanics, onSearchTextChange, onChange } = props;
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div role="search" aria-label="Filter repair tickets" className="mb-4 flex items-center gap-2">
        <SearchField searchText={searchText} onSearchTextChange={onSearchTextChange} labelled={false} />
        <FiltersSheet {...props} />
      </div>
    );
  }

  return (
    <div role="search" aria-label="Filter repair tickets" className="mb-4 grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
      <SearchField searchText={searchText} onSearchTextChange={onSearchTextChange} labelled />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="repairs-status" className={LABEL}>
          Status
        </Label>
        <Select value={value.status} onValueChange={(status) => onChange({ status: status as OpenStatusFilter })}>
          <SelectTrigger id="repairs-status" className="w-full lg:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="all">All open</SelectItem>
              {OPEN_STATUS_FILTERS.map((status) => (
                <SelectItem key={status} value={status}>
                  {statusLabel(status)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {mechanics && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="repairs-mechanic" className={LABEL}>
            Mechanic
          </Label>
          <Select value={value.mechanicId} onValueChange={(mechanicId) => onChange({ mechanicId })}>
            <SelectTrigger id="repairs-mechanic" className="w-full lg:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All mechanics</SelectItem>
                {mechanics.map((mechanic) => (
                  <SelectItem key={mechanic.id} value={mechanic.id}>
                    {mechanic.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      )}

      <SwitchRow id="repairs-overdue" checked={value.overdue} label="Overdue only" onCheckedChange={(overdue) => onChange({ overdue })} />
      {/* Spec 0047: reached from a dashboard bar; shown only while on, so it can be turned off */}
      {value.stage && <SwitchRow id="repairs-stage" checked label={STAGE_LABELS[value.stage]} onCheckedChange={() => onChange({ stage: null })} />}
      {/* Spec 0029, AC-35: reached from the dashboard card; shown only while on, so it can be turned off */}
      {value.truckRemoved && (
        <SwitchRow id="repairs-truck-removed" checked label="Truck removed in VMMS only" onCheckedChange={(truckRemoved) => onChange({ truckRemoved })} />
      )}
    </div>
  );
}
