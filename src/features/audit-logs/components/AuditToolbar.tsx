import { useEffect, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { roleLabel } from '../../../lib/roles';
import type { AuditChoices, AuditQuery } from '../../../lib/api/auditApi';
import {
  countText,
  DEFAULT_FILTERS,
  filterChips,
  removeChip,
  type AuditFilterState,
} from '../lib/auditQuery';
import { AuditExportMenu } from './AuditExportMenu';
import { ChangeMenu } from './ChangeMenu';
import { DateMenu } from './DateMenu';
import { MoreFilters } from './MoreFilters';
import { PersonMenu } from './PersonMenu';

const SEARCH_WAIT_MS = 300;

/** The search box types freely and reports 300 ms after typing stops. */
export function SearchBox({ value, onSearch }: { value: string; onSearch: (value: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  // The value changed from outside (Clear all, Back): the box follows
  if (value !== seen) {
    setSeen(value);
    setDraft(value);
  }
  useEffect(() => {
    if (draft === value) return;
    const timer = setTimeout(() => onSearch(draft), SEARCH_WAIT_MS);
    return () => clearTimeout(timer);
  }, [draft, value, onSearch]);

  return (
    <label className="flex h-10 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 text-muted-foreground focus-within:border-primary focus-within:ring-1 focus-within:ring-primary md:w-auto md:max-w-55 md:min-w-40 md:flex-1 wide:max-w-66">
      <Search aria-hidden="true" className="size-4 shrink-0" />
      <input
        aria-label="Search"
        placeholder="Plate, ticket or reason"
        maxLength={100}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-muted-foreground"
      />
    </label>
  );
}

interface AuditToolbarProps {
  filters: AuditFilterState;
  choices: AuditChoices | null;
  onRetryChoices?: () => void;
  today: string;
  count: number | null;
  onChange: (patch: Partial<AuditFilterState>) => void;
  onSearch: (q: string) => void;
  onCopyLink: () => void;
  /** The list's query, which the Export menu narrows or widens. */
  exportQuery: AuditQuery;
  /** Absent without the export right. */
  onExport?: (params: AuditQuery) => void;
  exporting: boolean;
}

export function AuditToolbar({ filters, choices, onRetryChoices, today, count, onChange, onSearch, onCopyLink, exportQuery, onExport, exporting }: AuditToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <SearchBox value={filters.q} onSearch={onSearch} />
      <DateMenu value={filters} today={today} onChange={onChange} />
      <PersonMenu choices={choices} picked={filters.people} onChange={(people) => onChange({ people })} onRetry={onRetryChoices} />
      <ChangeMenu choices={choices} picked={filters.change} onChange={(change) => onChange({ change })} onRetry={onRetryChoices} />
      <MoreFilters choices={choices} filters={filters} onChange={onChange} onRetry={onRetryChoices} />
      <div className="ml-auto flex items-center gap-1.5">
        {count !== null && (
          <span role="status" className="text-body whitespace-nowrap text-muted-foreground tabular-nums">
            {countText(count)}
          </span>
        )}
        {/* QA: plainly a copy link button, with its words, a tooltip and a toast */}
        <Button variant="outline" title="Copy a link to this view, with its filters, to send to someone" onClick={onCopyLink}>
          <Link2 aria-hidden="true" />
          Copy link
        </Button>
        {onExport && <AuditExportMenu filtered={exportQuery} filteredCount={count} exporting={exporting} onExport={onExport} />}
      </div>
    </div>
  );
}

export function FilterChips({
  filters,
  choices,
  onChange,
}: {
  filters: AuditFilterState;
  choices: AuditChoices | null;
  onChange: (next: AuditFilterState) => void;
}) {
  const chips = filterChips(filters, choices, roleLabel);
  if (!chips.length) return null;
  return (
    <ul className="flex items-center gap-2 overflow-x-auto" aria-label="Filters in use">
      {chips.map((chip) => (
        <li key={chip.key} className="flex h-8 max-md:h-11 shrink-0 items-center gap-1.5 rounded-lg bg-info-bg pr-1 pl-2.5 text-small">
          <span className="text-muted-foreground">{chip.label}</span>
          <span className="max-w-80 truncate font-medium text-foreground">{chip.value}</span>
          <button
            type="button"
            aria-label={`Remove ${chip.label} filter`}
            onClick={() => onChange(removeChip(filters, chip.key))}
            className="inline-flex size-6 max-md:size-11 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </li>
      ))}
      <li className="shrink-0">
        <Button variant="link" size="sm" className="max-md:h-11" onClick={() => onChange(DEFAULT_FILTERS)}>
          Clear all
        </Button>
      </li>
    </ul>
  );
}
