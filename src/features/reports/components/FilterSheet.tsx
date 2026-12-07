import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { FilterFields } from './ReportFilters';
import type { Choices } from '../hooks/useChoices';
import type { ReportQuery } from '../lib/reportQuery';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: string[];
  query: ReportQuery;
  onChange: (query: ReportQuery) => void;
  choices: Choices;
  onClear: () => void;
  canClear: boolean;
  /** Rows the current filters match, for "Show 42 repairs" */
  total: number | null;
  /** What a row is called on this report, plural */
  noun: { singular: string; plural: string };
}

/** Phone: the same stacked filters in a bottom sheet; changes apply at once and the button just closes it. */
export function FilterSheet({ open, onOpenChange, filters, query, onChange, choices, onClear, canClear, total, noun }: Props) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" style={{ maxHeight: '85dvh' }} className="gap-0 overflow-hidden rounded-t-xl p-0">
        <SheetHeader className="border-b border-border px-4 py-3">
          <SheetTitle>Filters</SheetTitle>
          <SheetDescription className="sr-only">Narrow the report. Changes apply as you make them.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4">
          <FilterFields filters={filters} query={query} onChange={onChange} choices={choices} />
          <button type="button" disabled={!canClear} onClick={onClear} className="self-start rounded-md text-body font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground disabled:no-underline">
            Clear filters
          </button>
        </div>
        <div className="border-t border-border p-4">
          <Button className="w-full" size="touch" onClick={() => onOpenChange(false)}>
            {total === null ? 'Show results' : `Show ${total.toLocaleString('en-US')} ${total === 1 ? noun.singular : noun.plural}`}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
