import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { SavedReport } from '@/lib/api/reportsApi';
import { customError, PERIOD_LABELS, PERIOD_PRESETS, presetRange, resolvedText, type PeriodPreset } from '../lib/period';
import { setFilter, withChange, type ListFilter, type ReportQuery } from '../lib/reportQuery';
import { DATE_BY_OPTIONS, FILTER_LABELS, GROUP_OPTIONS, isListFilter, splitFilters } from '../lib/reportView';
import { MultiSelect } from './MultiSelect';
import { summary, type Option } from '../lib/options';
import type { Choices } from '../hooks/useChoices';

const PERIOD_OPTIONS: Option[] = PERIOD_PRESETS.map((p) => ({ value: p, label: PERIOD_LABELS[p] }));

interface FilterControls {
  filters: string[];
  query: ReportQuery;
  onChange: (query: ReportQuery) => void;
  choices: Choices;
}

/** Every dropdown the report supports, stacked, with the period's resolved dates under it. */
export function FilterFields(props: FilterControls) {
  const { filters, query, onChange, choices } = props;
  const { panel, more } = splitFilters(filters);
  const [custom, setCustom] = useState({ from: query.from, to: query.to });
  const range = query.period === 'custom' ? null : presetRange(query.period, new Date());
  const error = query.period === 'custom' && (custom.from || custom.to) ? customError(custom.from, custom.to) : null;

  const field = (name: string) => {
    const label = FILTER_LABELS[name] ?? name;
    if (name === 'period') {
      return (
        <div key={name} className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-muted-strong">{label}</span>
          <MultiSelect
            label={label}
            single
            options={PERIOD_OPTIONS}
            value={[query.period]}
            onChange={(v) => onChange(withChange(query, { period: (v[0] as PeriodPreset | undefined) ?? 'this_month', from: '', to: '' }))}
          />
          {query.period === 'custom' ? (
            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="date"
                  aria-label="From"
                  value={custom.from}
                  onChange={(e) => {
                    const next = { ...custom, from: e.target.value };
                    setCustom(next);
                    if (!customError(next.from, next.to)) onChange(withChange(query, { from: next.from, to: next.to }));
                  }}
                />
                <Input
                  type="date"
                  aria-label="To (last day included)"
                  value={custom.to}
                  onChange={(e) => {
                    const next = { ...custom, to: e.target.value };
                    setCustom(next);
                    if (!customError(next.from, next.to)) onChange(withChange(query, { from: next.from, to: next.to }));
                  }}
                />
              </div>
              {error && <p className="text-small text-error">{error}</p>}
            </div>
          ) : (
            range && <p className="px-1 text-body text-muted-strong">{resolvedText(range.from, range.to)}</p>
          )}
        </div>
      );
    }
    if (name === 'dateBy' || name === 'group') {
      const options = name === 'dateBy' ? DATE_BY_OPTIONS : GROUP_OPTIONS;
      const value = name === 'dateBy' ? query.dateBy : query.group;
      return (
        <div key={name} className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-muted-strong">{label}</span>
          <MultiSelect label={label} single allText={options[0].label} options={options} value={value ? [value] : []} onChange={(v) => onChange(withChange(query, name === 'dateBy' ? { dateBy: v[0] ?? null } : { group: v[0] ?? null }))} />
        </div>
      );
    }
    if (!isListFilter(name)) return null;
    const options = choices(name);
    // A filter with no choices to offer (a list that failed or is empty) stays out of the way
    if (options.length === 0) return null;
    return (
      <div key={name} className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-muted-strong">{label}</span>
        <MultiSelect label={label} options={options} value={query.filters[name] ?? []} onChange={(v) => onChange(setFilter(query, name, v))} />
      </div>
    );
  };

  return (
    <>
      {panel.map(field)}
      {more.length > 0 && <MoreFilters names={more} field={field} query={query} choices={choices} />}
    </>
  );
}

function MoreFilters({ names, field, query, choices }: { names: string[]; field: (n: string) => React.ReactNode; query: ReportQuery; choices: (n: string) => Option[] }) {
  const [open, setOpen] = useState(() => names.some((n) => isListFilter(n) && (query.filters[n]?.length ?? 0) > 0));
  const text = names.map((n) => FILTER_LABELS[n]?.toLowerCase()).join(', ');
  const set = names.filter((n) => isListFilter(n) && (query.filters[n]?.length ?? 0) > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-small font-semibold text-muted-strong">More filters</span>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-body outline-none focus-visible:border-primary focus-visible:inset-ring-1 focus-visible:inset-ring-primary"
        >
          <span className="truncate text-muted-strong">{set.length ? set.map((n) => `${FILTER_LABELS[n]}: ${summary(choices(n), query.filters[n as ListFilter] ?? [])}`).join(', ') : text.charAt(0).toUpperCase() + text.slice(1)}</span>
          <ChevronRight aria-hidden="true" className={`size-4 shrink-0 opacity-60 transition-transform ${open ? 'rotate-90' : ''}`} />
        </button>
      </div>
      {open && names.map(field)}
    </div>
  );
}

interface PanelProps extends FilterControls {
  saved: SavedReport[];
  onHide: () => void;
  onClear: () => void;
  canClear: boolean;
}

/** The left card: title and Hide, the dropdowns, Clear filters, and the saved versions. */
export function FiltersPanel({ saved, onHide, onClear, canClear, ...controls }: PanelProps) {
  return (
    <aside aria-label="Filters" className="flex min-h-0 flex-col gap-4 overflow-y-auto rounded-xl bg-card p-4 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-group font-semibold">Filters</h2>
        <Button type="button" variant="ghost" size="sm" onClick={onHide} className="text-muted-strong">
          <ChevronLeft aria-hidden="true" />
          Hide
        </Button>
      </div>
      <FilterFields {...controls} />
      <button type="button" disabled={!canClear} onClick={onClear} className="self-start rounded-md text-body font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground disabled:no-underline">
        Clear filters
      </button>
      {saved.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
          <h3 className="text-body font-semibold">Your saved versions</h3>
          {saved.map((s) => (
            <Link key={s.id} to={`/reports/${s.reportKey}?saved=${s.id}`} className="rounded-md text-body font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
              {s.name}
              <span className="block text-small font-normal text-muted-strong">{s.mine ? 'Only you' : s.shared ? `Shared by ${s.ownerName}` : s.ownerName}</span>
            </Link>
          ))}
        </div>
      )}
    </aside>
  );
}
