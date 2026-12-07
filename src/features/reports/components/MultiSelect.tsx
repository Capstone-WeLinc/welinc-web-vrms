import { useState } from 'react';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fieldControl } from '@/components/ui/field-styles';
import { cn } from '@/lib/utils';
import { summary, type Option } from '../lib/options';

interface MultiSelectProps {
  label: string;
  options: Option[];
  value: string[];
  onChange: (value: string[]) => void;
  /** Word for an empty choice, "All" by default */
  allText?: string;
  /** One value only: picking replaces and closes */
  single?: boolean;
  searchable?: boolean;
  /** Shown after the choice, such as "(3)" */
  className?: string;
}

// One filter dropdown for the Filters panel: a labelled trigger that opens a checklist (AC-14).
export function MultiSelect({ label, options, value, onChange, allText = 'All', single, searchable = options.length > 8, className }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const active = value.length > 0;
  const toggle = (v: string) => {
    if (single) {
      onChange(value[0] === v ? [] : [v]);
      setOpen(false);
      return;
    }
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${label}: ${summary(options, value, allText)}`}
          className={cn(fieldControl, 'flex h-10 w-full items-center justify-between gap-2 px-3 text-left text-body', active && 'border-primary bg-accent font-semibold text-primary', className)}
        >
          <span className="truncate">{summary(options, value, allText)}</span>
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-56 p-0">
        <Command>
          {searchable && <CommandInput placeholder={`Search ${label.toLowerCase()}`} />}
          <CommandList>
            <CommandEmpty>No match found.</CommandEmpty>
            {options.map((o) => (
              <CommandItem key={o.value} value={o.label} onSelect={() => toggle(o.value)}>
                <span className="flex-1 truncate">{o.label}</span>
                <CheckIcon aria-hidden="true" className={cn('shrink-0', value.includes(o.value) ? 'opacity-100' : 'opacity-0')} />
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
