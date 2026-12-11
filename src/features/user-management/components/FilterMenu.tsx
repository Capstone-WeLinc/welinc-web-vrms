import { Check, Plus, X } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { chipValue, type FilterOption } from '../lib/filterOptions';

interface FilterMenuProps {
  label: string;
  options: FilterOption[];
  picked: string[];
  onChange: (next: string[]) => void;
  /** One value at a time (Work): picking another replaces it, picking it again clears it. */
  single?: boolean;
  disabled?: boolean;
  /** Shown as the button's title while disabled. */
  disabledReason?: string;
}

/** A tick box drawn inside a menu item; the item itself carries the checked state. */
function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-4.5 shrink-0 items-center justify-center rounded-sm border border-input bg-card',
        on && 'border-primary bg-primary',
      )}
    >
      {on && <Check className="size-3.5 text-primary-foreground!" strokeWidth={3} />}
    </span>
  );
}

/**
 * Spec 0050, AC-2: a filter at rest is a dashed "+ Role" button; once set it becomes a filled chip
 * with its values ("Garage: Sta. Rosa +1") and its own ×. OR inside one filter.
 */
export function FilterMenu({ label, options, picked, onChange, single = false, disabled = false, disabledReason }: FilterMenuProps) {
  const set = picked.length > 0;
  const toggle = (value: string) => {
    if (single) onChange(picked.includes(value) ? [] : [value]);
    else onChange(picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value]);
  };

  return (
    <Popover>
      <span
        className={cn(
          'inline-flex h-9 shrink-0 items-center rounded-lg text-small font-medium max-md:h-11',
          set ? 'bg-info-bg pr-1 text-primary' : 'border border-dashed border-input text-muted-foreground hover:bg-card hover:text-foreground',
          disabled && 'opacity-50',
        )}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            title={disabled ? disabledReason : undefined}
            className="inline-flex h-full items-center gap-1.5 rounded-lg px-3 whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
          >
            {set ? (
              <>
                <span className="font-medium text-primary/80">{label}:</span>
                <span className="max-w-60 truncate font-semibold">{chipValue(options, picked)}</span>
              </>
            ) : (
              <>
                <Plus aria-hidden="true" className="size-4" />
                {label}
              </>
            )}
          </button>
        </PopoverTrigger>
        {set && (
          <button
            type="button"
            aria-label={`Clear the ${label} filter`}
            onClick={() => onChange([])}
            className="inline-flex size-6 items-center justify-center rounded-md outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring max-md:size-11"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </span>
      <PopoverContent align="start" className="w-72 p-0">
        <Command>
          {options.length > 8 && <CommandInput placeholder={`Find a ${label.toLowerCase()}`} />}
          <CommandList>
            <CommandEmpty>No match</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const on = picked.includes(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={`${option.label} ${option.value}`}
                    onSelect={() => toggle(option.value)}
                    aria-checked={on}
                    className="max-md:min-h-11"
                  >
                    <CheckMark on={on} />
                    <span className={cn('min-w-0 flex-1 truncate', option.warn && 'text-warning')}>{option.label}</span>
                    {option.count !== undefined && <span className="text-caption text-muted-foreground tabular-nums">{option.count}</span>}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
