import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { roleLabel } from '../../../lib/roles';
import type { AuditChoices } from '../../../lib/api/auditApi';
import { toggleValue } from '../lib/auditQuery';
import { ActorTile } from './ActorTile';
import { CheckMark, ChoicesFailed, FilterButton } from './MenuParts';

const SOURCES = [
  { id: 'SYSTEM', name: 'System', source: 'SYSTEM' as const },
  { id: 'VMMS', name: 'VMMMS', source: 'VMMS' as const },
  { id: 'BMS', name: 'BMS', source: 'BMS' as const },
];

export function PersonList({
  choices,
  picked,
  onChange,
}: {
  choices: AuditChoices;
  picked: string[];
  onChange: (next: string[]) => void;
}) {
  const item = (id: string, name: string, source: 'PERSON' | 'SYSTEM' | 'VMMS' | 'BMS', role: string | null) => {
    const on = picked.includes(id);
    return (
      <CommandItem
        key={id}
        className="max-md:min-h-11"
        value={`${name} ${role ? roleLabel(role) : ''} ${id}`}
        onSelect={() => onChange(toggleValue(picked, id))}
        aria-checked={on}
      >
        <CheckMark state={on ? 'all' : 'none'} />
        <ActorTile actor={{ name, source }} />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        {role && <span className="text-caption text-muted-foreground">{roleLabel(role)}</span>}
      </CommandItem>
    );
  };
  return (
    <Command>
      <CommandInput placeholder="Find a person or role" />
      <CommandList>
        <CommandEmpty>No match</CommandEmpty>
        <CommandGroup>{choices.people.map((p) => item(p.id, p.name, 'PERSON', p.role))}</CommandGroup>
        <CommandGroup heading="Not a person">{SOURCES.map((s) => item(s.id, s.name, s.source, null))}</CommandGroup>
      </CommandList>
    </Command>
  );
}

export function PersonMenu({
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
        <FilterButton active={picked.length > 0}>Person</FilterButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-88 p-0">
        {choices ? <PersonList choices={choices} picked={picked} onChange={onChange} /> : <ChoicesFailed onRetry={onRetry} />}
      </PopoverContent>
    </Popover>
  );
}
