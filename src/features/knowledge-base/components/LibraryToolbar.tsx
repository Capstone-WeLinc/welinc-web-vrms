import { Search, X } from 'lucide-react';
import { Combobox } from '@/components/ui/combobox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { SearchSort, TruckModelOption } from '../../../lib/api/knowledgeApi';
import { SEARCH_MAX_LENGTH, sortsFor, STATUS_VIEWS, type LibraryView } from '../lib/libraryFilters';
import { truckModelText } from '@/lib/utils/truckModel';

interface LibraryToolbarProps {
  searchText: string;
  sort: SearchSort;
  /** The current search text sent to the server; Best match shows only while it is set. */
  q: string;
  model: string;
  models: TruckModelOption[];
  onModelChange: (model: string) => void;
  view: LibraryView;
  /** Guides per status for the Status menu; editors only. */
  viewCounts?: Partial<Record<LibraryView, number>>;
  onViewChange: (view: LibraryView) => void;
  isEditor: boolean;
  onSearchTextChange: (text: string) => void;
  onClearSearch: () => void;
  onSortChange: (sort: SearchSort) => void;
}

/** One large search box, the truck model picker, the Status menu (editors) and the sort menu (spec 0044, AC-5 and AC-8). */
export function LibraryToolbar({ searchText, sort, q, model, models, onModelChange, view, viewCounts, onViewChange, isEditor, onSearchTextChange, onClearSearch, onSortChange }: LibraryToolbarProps) {
  return (
    <div role="search" aria-label="Search the knowledge base" className="flex min-w-0 flex-1 items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="What is the truck doing?"
          className="h-11 pr-11 pl-10 text-base-input"
          placeholder="What is the truck doing?"
          maxLength={SEARCH_MAX_LENGTH}
          value={searchText}
          onChange={(e) => onSearchTextChange(e.target.value)}
        />
        {searchText && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear search"
            className="absolute top-1/2 right-1 size-9 -translate-y-1/2"
            onClick={onClearSearch}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {models.length > 0 && (
        <Combobox
          aria-label="Truck model"
          className="h-11 w-44 shrink-0"
          value={model}
          onValueChange={onModelChange}
          placeholder="All truck models"
          searchPlaceholder="Search truck models"
          emptyText="No truck model matches."
          options={[
            { value: 'all', label: 'All truck models' },
            ...models.map((m) => ({ value: m.key, label: `${truckModelText(m.label)} (${m.count})`, keywords: [m.label] })),
          ]}
        />
      )}
      {isEditor && (
        <Select value={view} onValueChange={(next) => onViewChange(next as LibraryView)}>
          <SelectTrigger aria-label="Status" className="h-11 w-36 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STATUS_VIEWS.map((v) => (
                <SelectItem key={v.value} value={v.value}>
                  {v.label}
                  {viewCounts?.[v.value] != null && ` (${viewCounts[v.value]})`}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      {isEditor && (
        <Select value={sort} onValueChange={(next) => onSortChange(next as SearchSort)}>
          <SelectTrigger aria-label="Sort by" className="h-11 w-48 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {sortsFor(q).map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
