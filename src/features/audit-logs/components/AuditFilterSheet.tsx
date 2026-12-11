import { useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import type { AuditChoices } from '../../../lib/api/auditApi';
import {
  DEFAULT_FILTERS,
  filterChips,
  isFiltered,
  moreCount,
  type AuditFilterState,
} from '../lib/auditQuery';
import { dateLabel } from '../lib/auditWords';
import { roleLabel } from '../../../lib/roles';
import { SearchBox } from './AuditToolbar';
import { ChangeList } from './ChangeMenu';
import { DateOptions } from './DateMenu';
import { ChoicesFailed } from './MenuParts';
import { MoreFields } from './MoreFilters';
import { PersonList } from './PersonMenu';

// Spec 0045, AC-22: on a phone the filters open in a bottom sheet.

type Step = 'all' | 'date' | 'person' | 'change';
const TITLES: Record<Step, string> = { all: 'Filters', date: 'Date', person: 'Person', change: 'Type of change' };

interface AuditFilterSheetProps {
  filters: AuditFilterState;
  choices: AuditChoices | null;
  today: string;
  count: number | null;
  onChange: (patch: Partial<AuditFilterState>) => void;
  onSearch: (q: string) => void;
  onRetryChoices?: () => void;
}

function Row({ label, value, onClick }: { label: string; value: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-12 w-full items-center gap-3 border-b text-left text-body outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <span>{label}</span>
      <span className="ml-auto min-w-0 truncate text-muted-foreground">{value}</span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
    </button>
  );
}

export function AuditFilterSheet(props: AuditFilterSheetProps) {
  const { filters, choices, today, count, onChange, onSearch, onRetryChoices } = props;
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('all');
  const chips = filterChips(filters, choices, roleLabel);
  const chipValue = (key: 'people' | 'change', none: string) => chips.find((chip) => chip.key === key)?.value ?? none;
  const inUse = [filters.period !== '7d', filters.people.length > 0, filters.change.length > 0].filter(Boolean).length + moreCount(filters);
  const failed = <ChoicesFailed onRetry={onRetryChoices} />;

  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1 *:h-11">
        <SearchBox value={filters.q} onSearch={onSearch} />
      </div>
      <Button
        variant="outline"
        className="h-11"
        onClick={() => {
          setStep('all');
          setOpen(true);
        }}
      >
        <SlidersHorizontal aria-hidden="true" />
        Filters
        {inUse > 0 && (
          <span className="inline-flex min-w-5 items-center justify-center rounded-md bg-primary px-1 text-caption text-primary-foreground">
            {inUse}
          </span>
        )}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" showCloseButton={false} className="max-h-11/12 gap-0">
          <div className="flex shrink-0 items-center gap-1 border-b py-2 pr-2 pl-4">
            {step !== 'all' && (
              <Button variant="ghost" size="icon-touch" className="-ml-3" aria-label="Back" onClick={() => setStep('all')}>
                <ChevronLeft aria-hidden="true" />
              </Button>
            )}
            <SheetTitle className="flex-1">{TITLES[step]}</SheetTitle>
            <SheetDescription className="sr-only">Narrow the audit log</SheetDescription>
            {step === 'all' && isFiltered(filters) && (
              <Button variant="link" className="h-11" onClick={() => onChange(DEFAULT_FILTERS)}>
                Clear all
              </Button>
            )}
            <Button variant="ghost" size="icon-touch" aria-label="Close" onClick={() => setOpen(false)}>
              <X aria-hidden="true" />
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {step === 'all' && (
              <div className="flex flex-col px-4">
                <Row label="Date" value={dateLabel(filters)} onClick={() => setStep('date')} />
                <Row label="Person" value={chipValue('people', 'Anyone')} onClick={() => setStep('person')} />
                <Row label="Type of change" value={chipValue('change', 'All types')} onClick={() => setStep('change')} />
                <div className="grid gap-3 py-4 [&_button]:min-h-11 [&_input]:min-h-11">
                  {choices ? <MoreFields choices={choices} filters={filters} onChange={onChange} /> : failed}
                </div>
              </div>
            )}
            {step === 'date' && (
              <div className="p-2">
                <DateOptions value={filters} today={today} onChange={onChange} />
              </div>
            )}
            {step === 'person' &&
              (choices ? <PersonList choices={choices} picked={filters.people} onChange={(people) => onChange({ people })} /> : failed)}
            {step === 'change' &&
              (choices ? <ChangeList choices={choices} picked={filters.change} onChange={(change) => onChange({ change })} /> : failed)}
          </div>
          <div className="shrink-0 p-4">
            <Button size="touch" className="w-full" onClick={() => setOpen(false)}>
              {count === null ? 'Done' : `Show ${count.toLocaleString()} ${count === 1 ? 'change' : 'changes'}`}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
