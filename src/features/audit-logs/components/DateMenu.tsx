import { useState } from 'react';
import { Calendar, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { addDays, AUDIT_PERIODS, type AuditFilterState, type AuditPeriod } from '../lib/auditQuery';
import { dateLabel } from '../lib/auditWords';
import { FilterButton } from './MenuParts';

type Dates = Pick<AuditFilterState, 'period' | 'from' | 'to'>;

/** The custom pair shows the last included day; `to` is held as the day after. */
function CustomDates({ from, to, today, onChange }: Dates & { today: string; onChange: (next: Dates) => void }) {
  const [draft, setDraft] = useState({ from, last: addDays(to, -1) });
  const wrong = !!draft.from && !!draft.last && draft.from > draft.last;
  const change = (next: { from: string; last: string }) => {
    setDraft(next);
    if (next.from && next.last && next.from <= next.last) {
      onChange({ period: 'custom', from: next.from, to: addDays(next.last, 1) });
    }
  };
  return (
    <div className="mt-1 flex flex-col gap-2 border-t px-2 pt-2 pb-1">
      <div className="grid grid-cols-2 gap-2">
        <Label className="flex-col items-start gap-1">
          From
          <Input type="date" max={today} value={draft.from} onChange={(e) => change({ ...draft, from: e.target.value })} />
        </Label>
        <Label className="flex-col items-start gap-1">
          To
          <Input type="date" max={today} value={draft.last} onChange={(e) => change({ ...draft, last: e.target.value })} />
        </Label>
      </div>
      {wrong && <p role="alert" className="text-small text-destructive">The start must be before the end.</p>}
    </div>
  );
}

export function DateOptions({ value, today, onChange }: { value: Dates; today: string; onChange: (next: Dates) => void }) {
  const pick = (period: AuditPeriod) => {
    if (period !== 'custom') return onChange({ period, from: '', to: '' });
    if (value.period !== 'custom') onChange({ period, from: addDays(today, -6), to: addDays(today, 1) });
  };
  return (
    <div className="flex flex-col">
      {AUDIT_PERIODS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value.period === option.value}
          onClick={() => pick(option.value)}
          className="flex h-9 max-md:h-11 items-center gap-2 rounded-md px-2 text-left text-body outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:font-semibold"
        >
          <Check aria-hidden="true" className={cn('size-4', value.period !== option.value && 'invisible')} />
          {option.label}
        </button>
      ))}
      {value.period === 'custom' && <CustomDates {...value} today={today} onChange={onChange} />}
    </div>
  );
}

export function DateMenu(props: { value: Dates; today: string; onChange: (next: Dates) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <FilterButton active={props.value.period !== '7d'}>
          <Calendar aria-hidden="true" />
          {dateLabel(props.value)}
        </FilterButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-1.5">
        <DateOptions {...props} />
      </PopoverContent>
    </Popover>
  );
}
