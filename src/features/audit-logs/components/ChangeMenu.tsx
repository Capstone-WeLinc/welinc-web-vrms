import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { AuditChoices } from '../../../lib/api/auditApi';
import { categoryState, toggleCategory, toggleType, toggleValue, WORTH_CHECKING_KEY } from '../lib/auditQuery';
import { CheckMark, ChoicesFailed, FilterButton } from './MenuParts';

const matches = (text: string, search: string) => text.toLowerCase().includes(search);

export function ChangeList({
  choices,
  picked,
  onChange,
}: {
  choices: AuditChoices;
  picked: string[];
  onChange: (next: string[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const wanted = search.trim().toLowerCase();
  const worthOn = picked.includes(WORTH_CHECKING_KEY);
  const showWorth = !wanted || matches('Worth checking', wanted);
  const groups = choices.changes.flatMap((category) => {
    const types = !wanted || matches(category.label, wanted) ? category.types : category.types.filter((t) => matches(t.label, wanted));
    return types.length ? [{ category, types }] : [];
  });

  return (
    // Filtering is ours: a match on one kind keeps its category above it
    <Command shouldFilter={false}>
      {/* QA: the old "Change" label read as a button; say what the list picks */}
      <p className="border-b px-3 py-2 text-small text-muted-foreground">
        Show only some kinds of change, like status changes, edited costs or new photos. Pick none to see every kind.
      </p>
      <CommandInput placeholder="Find a type of change" value={search} onValueChange={setSearch} />
      <CommandList className="max-h-96">
        {!showWorth && groups.length === 0 && <CommandEmpty>No match</CommandEmpty>}
        <CommandGroup>
          {showWorth && (
            <CommandItem
              className="max-md:min-h-11"
              value={WORTH_CHECKING_KEY}
              aria-checked={worthOn}
              onSelect={() => onChange(toggleValue(picked, WORTH_CHECKING_KEY))}
            >
              <CheckMark state={worthOn ? 'all' : 'none'} />
              <span className="flex flex-col">
                <span className="font-semibold">Worth checking</span>
                <span className="text-caption text-muted-foreground">Overrides, unlocks and removals</span>
              </span>
            </CommandItem>
          )}
          {groups.map(({ category, types }) => {
            const state = categoryState(picked, category);
            const single = category.types.length < 2;
            const expanded = !single && (!!wanted || open.includes(category.category));
            return (
              <div key={category.category}>
                <div className="flex items-center gap-1">
                  <CommandItem
                    className="flex-1 max-md:min-h-11"
                    value={category.category}
                    aria-checked={state === 'some' ? 'mixed' : state === 'all'}
                    onSelect={() => onChange(toggleCategory(picked, category))}
                  >
                    <CheckMark state={state} />
                    {category.label}
                  </CommandItem>
                  {!single && !wanted && (
                    <button
                      type="button"
                      aria-expanded={expanded}
                      aria-label={`Show ${category.label} changes`}
                      onClick={() => setOpen(toggleValue(open, category.category))}
                      className="inline-flex size-8 max-md:size-11 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {expanded ? <ChevronUp aria-hidden="true" className="size-4" /> : <ChevronDown aria-hidden="true" className="size-4" />}
                    </button>
                  )}
                </div>
                {expanded &&
                  types.map((type) => {
                    const on = state === 'all' || picked.includes(type.type);
                    return (
                      <CommandItem
                        key={type.type}
                        className="pl-9 max-md:min-h-11"
                        value={type.type}
                        aria-checked={on}
                        onSelect={() => onChange(toggleType(picked, category, type.type))}
                      >
                        <CheckMark state={on ? 'all' : 'none'} />
                        {type.label}
                      </CommandItem>
                    );
                  })}
              </div>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

export function ChangeMenu({
  choices,
  picked,
  onChange,
  onRetry,
}: {
  choices: AuditChoices | null;
  picked: string[];
  onChange: (next: string[]) => void;
  onRetry?: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterButton active={picked.length > 0}>Type of change</FilterButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-84 p-0">
        {choices ? <ChangeList choices={choices} picked={picked} onChange={onChange} /> : <ChoicesFailed onRetry={onRetry} />}
      </PopoverContent>
    </Popover>
  );
}
