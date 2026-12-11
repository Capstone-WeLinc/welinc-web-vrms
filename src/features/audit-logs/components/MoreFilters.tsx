import { SlidersHorizontal } from 'lucide-react';
import { Combobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { roleLabel } from '../../../lib/roles';
import type { AuditChoices } from '../../../lib/api/auditApi';
import { moreCount, type AuditFilterState } from '../lib/auditQuery';
import { ChoicesFailed, FilterButton } from './MenuParts';

const ANY = 'any';
/** QA: a list longer than this gets a search box. */
const SEARCHABLE_FROM = 8;

function Pick({
  label,
  any,
  value,
  options,
  onChange,
}: {
  label: string;
  any: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  if (options.length > SEARCHABLE_FROM) {
    return (
      <Label className="min-w-0 flex-col items-stretch gap-1">
        {label}
        <Combobox
          aria-label={label}
          options={[{ value: ANY, label: any }, ...options]}
          value={value || ANY}
          onValueChange={(next) => onChange(next === ANY ? '' : next)}
          searchPlaceholder={`Search ${label.toLowerCase()}`}
          emptyText="No match"
        />
      </Label>
    );
  }
  return (
    <Label className="min-w-0 flex-col items-stretch gap-1">
      {label}
      <Select value={value || ANY} onValueChange={(next) => onChange(next === ANY ? '' : next)}>
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ANY}>{any}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Label>
  );
}

export function MoreFields({
  choices,
  filters,
  onChange,
}: {
  choices: AuditChoices;
  filters: AuditFilterState;
  onChange: (patch: Partial<AuditFilterState>) => void;
}) {
  return (
    <>
      <Pick
        label="Role"
        any="Any role"
        value={filters.role}
        options={choices.roles.map((role) => ({ value: role, label: roleLabel(role) }))}
        onChange={(role) => onChange({ role })}
      />
      <Pick
        label="Truck"
        any="All trucks"
        value={filters.vehicleId}
        options={choices.trucks.map((truck) => ({ value: truck.id, label: `${truck.plate} ${truck.model}` }))}
        onChange={(vehicleId) => onChange({ vehicleId })}
      />
      <Label className="min-w-0 flex-col items-stretch gap-1">
        Ticket ID
        <Input placeholder="REP-" maxLength={50} value={filters.ticket} onChange={(e) => onChange({ ticket: e.target.value })} />
      </Label>
      <Pick
        label="Field changed"
        any="Any field"
        value={filters.field}
        options={choices.fields.map((field) => ({ value: field.key, label: field.label }))}
        onChange={(field) => onChange({ field })}
      />
      <Pick
        label="Reason"
        any="With or without"
        value={filters.reason}
        options={[
          { value: 'yes', label: 'Has a reason' },
          { value: 'no', label: 'No reason given' },
        ]}
        onChange={(reason) => onChange({ reason: reason as AuditFilterState['reason'] })}
      />
    </>
  );
}

export function MoreFilters({
  choices,
  filters,
  onChange,
  onRetry,
}: {
  choices: AuditChoices | null;
  filters: AuditFilterState;
  onChange: (patch: Partial<AuditFilterState>) => void;
  onRetry?: () => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterButton active={moreCount(filters) > 0}>
          <SlidersHorizontal aria-hidden="true" />
          More filters
        </FilterButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-120 grid-cols-2 gap-3">
        {choices ? <MoreFields choices={choices} filters={filters} onChange={onChange} /> : <ChoicesFailed onRetry={onRetry} />}
      </PopoverContent>
    </Popover>
  );
}
