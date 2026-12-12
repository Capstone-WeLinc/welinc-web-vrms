import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DateRangeFilter } from '../../../components/shared/date-range/DateRangeFilter';
import type { DateRangeValue } from '../../../components/shared/date-range/dateRange';
import { FilterSelect } from '../../../components/shared/FilterSelect';
import type { VerifierOption } from '../../../lib/api/repairApi';
import type { HistoryFilterValues } from '../lib/historyFilters';

interface HistoryFiltersProps {
  value: HistoryFilterValues;
  verifiers: VerifierOption[];
  rangeError?: string;
  onChange: (value: HistoryFilterValues) => void;
}

/** One row of filters that name themselves; the outcome is picked on the cards above (list board r1). */
export function HistoryFilters({ value, verifiers, rangeError, onChange }: HistoryFiltersProps) {
  const set = (patch: Partial<HistoryFilterValues>) => onChange({ ...value, ...patch });

  return (
    <div role="search" aria-label="Filter repair history" className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-start">
      <div className="relative sm:col-span-2 lg:min-w-64 lg:flex-1">
        <Label htmlFor="history-search" className="sr-only">
          Search
        </Label>
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="history-search"
          type="search"
          className="pl-9"
          placeholder="Ticket ID, plate or driver"
          value={value.search}
          onChange={(e) => set({ search: e.target.value })}
        />
      </div>
      <FilterSelect
        label="Verified by"
        className="lg:w-52"
        value={value.verifierId}
        onValueChange={(verifierId) => set({ verifierId })}
        options={[{ value: 'all', label: 'Anyone' }, ...verifiers.map((verifier) => ({ value: verifier.id, label: verifier.name }))]}
      />
      <DateRangeFilter hideLabel value={value.range} error={rangeError} onChange={(range: DateRangeValue) => set({ range })} />
    </div>
  );
}
