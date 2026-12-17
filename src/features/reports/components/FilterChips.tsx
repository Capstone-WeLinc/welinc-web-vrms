import { X } from 'lucide-react';
import { PERIOD_LABELS, DEFAULT_PERIOD, resolvedText, presetRange } from '../lib/period';
import { clearFilters, setFilter, withChange, type ListFilter, type ReportQuery } from '../lib/reportQuery';
import { FILTER_LABELS } from '../lib/reportView';
import { summary } from '../lib/options';
import type { Choices } from '../hooks/useChoices';

/**
 * One removable chip per active filter, for the hidden panel: "Garage: Marikina ×", "Last month ×".
 * With `only`, just those filters, for the ones the open panel has no picker for.
 */
export function FilterChips({ query, snapshot, choices, onChange, only }: { query: ReportQuery; snapshot: boolean; choices: Choices; onChange: (q: ReportQuery) => void; only?: readonly ListFilter[] }) {
  const chips: { id: string; text: string; remove: () => void }[] = [];
  if (!only && !snapshot && query.period !== DEFAULT_PERIOD) {
    const range = query.period === 'custom' ? null : presetRange(query.period, new Date());
    chips.push({
      id: 'period',
      text: query.period === 'custom' ? resolvedText(query.from, query.to) || 'Custom' : PERIOD_LABELS[query.period] + (range ? '' : ''),
      remove: () => onChange(withChange(query, { period: DEFAULT_PERIOD, from: '', to: '' })),
    });
  }
  for (const [name, values] of Object.entries(query.filters) as [ListFilter, string[]][]) {
    if (!values?.length || (only && !only.includes(name))) continue;
    chips.push({ id: name, text: `${FILTER_LABELS[name] ?? name}: ${summary(choices(name), values)}`, remove: () => onChange(setFilter(query, name, [])) });
  }
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={c.remove} aria-label={`Remove ${c.text}`} className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-small font-semibold text-primary outline-none hover:bg-accent/70 focus-visible:ring-2 focus-visible:ring-ring">
            {c.text}
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </li>
      ))}
      {chips.length > 1 && (
        <li>
          <button type="button" onClick={() => onChange(clearFilters(query))} className="rounded-md px-1.5 py-1 text-small font-semibold text-muted-strong underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            Clear all
          </button>
        </li>
      )}
    </ul>
  );
}
