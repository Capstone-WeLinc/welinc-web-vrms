import { useState } from 'react';
import { Calendar, Check, ChevronDown, Truck, Warehouse, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { AnalyticsChoices, AnalyticsPeriod, AnalyticsPeriodRange } from '@/lib/api/analyticsApi';
import { cn } from '@/lib/utils';
import { formatRangeText } from '../lib/numbers';
import {
  DEFAULT_ANALYTICS_PERIOD,
  exclusiveToPickerTo,
  hasActiveFilters,
  manilaTodayIso,
  PERIOD_LABELS,
  pickerToExclusiveTo,
  PRESET_PERIODS,
  presetHintText,
  validateCustomDates,
  type AnalyticsQuery,
} from '../lib/query';

interface AnalyticsFiltersProps {
  query: AnalyticsQuery;
  periodRange: AnalyticsPeriodRange;
  choices: AnalyticsChoices;
  onChange: (next: AnalyticsQuery) => void;
  onReset: () => void;
}

const TRIGGER_BASE =
  'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-body font-medium whitespace-nowrap transition duration-(--duration-press) ease-enter outline-none active:scale-96 motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function triggerClass(active: boolean) {
  return cn(
    TRIGGER_BASE,
    active
      ? 'border-primary/30 bg-info-bg text-primary hover:bg-info-bg'
      : 'border-border bg-card text-foreground hover:bg-accent',
  );
}

export function AnalyticsFilters({
  query,
  periodRange,
  choices,
  onChange,
  onReset,
}: AnalyticsFiltersProps) {
  const [datesOpen, setDatesOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(periodRange.from);
  const [draftTo, setDraftTo] = useState(() => exclusiveToPickerTo(periodRange.to));
  const [customError, setCustomError] = useState<string | null>(null);

  const todayIso = manilaTodayIso();
  const dirty = hasActiveFilters(query);

  const dateLabel =
    query.period === 'custom'
      ? formatRangeText(periodRange.from, periodRange.to) || PERIOD_LABELS.custom
      : PERIOD_LABELS[query.period];

  const selectedGarage = choices.garages.find((g) => g.id === query.garageId);
  const garageLabel = selectedGarage?.name ?? 'All garages';

  const selectedType = choices.issueTypes.find((c) => c.id === query.categoryId);
  const typeLabel = selectedType?.name ?? 'All issue types';

  const selectedModel = choices.models.find((m) => m.id === query.model);
  const modelLabel = selectedModel?.name ?? 'All truck models';

  const handleDatesOpenChange = (open: boolean) => {
    if (open) {
      setDraftFrom(periodRange.from);
      setDraftTo(exclusiveToPickerTo(periodRange.to));
      setCustomError(null);
    }
    setDatesOpen(open);
  };

  const pickPreset = (preset: Exclude<AnalyticsPeriod, 'custom'>) => {
    onChange({ ...query, period: preset, from: '', to: '' });
    setDatesOpen(false);
  };

  const applyCustom = () => {
    const err = validateCustomDates(draftFrom, draftTo);
    if (err) {
      setCustomError(err);
      return;
    }
    setCustomError(null);
    onChange({
      ...query,
      period: 'custom',
      from: draftFrom,
      to: pickerToExclusiveTo(draftTo),
    });
    setDatesOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {dirty && (
        <Button type="button" variant="ghost" onClick={onReset} className="text-muted-strong">
          Reset
        </Button>
      )}

      <Popover open={datesOpen} onOpenChange={handleDatesOpenChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`Dates: ${dateLabel}`}
            className={triggerClass(query.period !== DEFAULT_ANALYTICS_PERIOD)}
          >
            <Calendar aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span>{dateLabel}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-2">
          <div role="group" aria-label="Preset periods" className="flex flex-col gap-0.5">
            {PRESET_PERIODS.map((preset) => {
              const selected = query.period === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => pickPreset(preset)}
                  className={cn(
                    'flex h-9 w-full items-center gap-2 rounded-md px-2.5 text-left text-body outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
                    selected ? 'font-semibold text-primary' : 'text-foreground',
                  )}
                >
                  <span className="flex size-4 shrink-0 items-center justify-center">
                    {selected && <Check aria-hidden="true" className="size-4 text-primary" />}
                  </span>
                  <span className="flex-1">{PERIOD_LABELS[preset]}</span>
                  <span className="text-small font-normal text-muted-foreground">
                    {presetHintText(preset)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-1.5 border-t border-divider px-2 pt-3 pb-1">
            <p className="text-body font-semibold text-foreground">Custom dates</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-label">From</span>
                <Input
                  type="date"
                  max={todayIso}
                  value={draftFrom}
                  onChange={(e) => {
                    setDraftFrom(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-label">To</span>
                <Input
                  type="date"
                  max={todayIso}
                  value={draftTo}
                  onChange={(e) => {
                    setDraftTo(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                />
              </label>
            </div>
            {customError && <p className="mt-1.5 text-small text-error">{customError}</p>}
            <Button type="button" className="mt-2.5 w-full" onClick={applyCustom}>
              Show these dates
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Garage: ${garageLabel}`}
            className={triggerClass(query.garageId !== null)}
          >
            <Warehouse aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span>{garageLabel}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          <DropdownMenuItem
            onSelect={() => onChange({ ...query, garageId: null })}
            className={cn(query.garageId === null && 'font-semibold text-primary')}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {query.garageId === null && <Check aria-hidden="true" className="size-4 text-primary" />}
            </span>
            All garages
          </DropdownMenuItem>
          {choices.garages.map((garage) => {
            const selected = query.garageId === garage.id;
            return (
              <DropdownMenuItem
                key={garage.id}
                onSelect={() => onChange({ ...query, garageId: garage.id })}
                className={cn(selected && 'font-semibold text-primary')}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {selected && <Check aria-hidden="true" className="size-4 text-primary" />}
                </span>
                {garage.name}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Issue type: ${typeLabel}`}
            className={triggerClass(query.categoryId !== null)}
          >
            <Wrench aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span>{typeLabel}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuItem
            onSelect={() => onChange({ ...query, categoryId: null })}
            className={cn(query.categoryId === null && 'font-semibold text-primary')}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {query.categoryId === null && <Check aria-hidden="true" className="size-4 text-primary" />}
            </span>
            All issue types
          </DropdownMenuItem>
          {choices.issueTypes.map((cat) => {
            const selected = query.categoryId === cat.id;
            return (
              <DropdownMenuItem
                key={cat.id}
                onSelect={() => onChange({ ...query, categoryId: cat.id })}
                className={cn(selected && 'font-semibold text-primary')}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {selected && <Check aria-hidden="true" className="size-4 text-primary" />}
                </span>
                {cat.name}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Truck model: ${modelLabel}`}
            className={triggerClass(query.model !== null)}
          >
            <Truck aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span>{modelLabel}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-h-80 min-w-52 overflow-y-auto">
          <DropdownMenuItem
            onSelect={() => onChange({ ...query, model: null })}
            className={cn(query.model === null && 'font-semibold text-primary')}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {query.model === null && <Check aria-hidden="true" className="size-4 text-primary" />}
            </span>
            All truck models
          </DropdownMenuItem>
          {choices.models.map((model) => {
            const selected = query.model === model.id;
            return (
              <DropdownMenuItem
                key={model.id}
                onSelect={() => onChange({ ...query, model: model.id })}
                className={cn(selected && 'font-semibold text-primary')}
              >
                <span className="flex size-4 shrink-0 items-center justify-center">
                  {selected && <Check aria-hidden="true" className="size-4 text-primary" />}
                </span>
                {model.name}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
