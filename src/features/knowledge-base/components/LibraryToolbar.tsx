import { Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { EntrySort } from '../../../lib/api/knowledgeApi';
import { SEARCH_MAX_LENGTH, SORTS } from '../lib/libraryFilters';

interface LibraryToolbarProps {
  searchText: string;
  sort: EntrySort;
  isEditor: boolean;
  onSearchTextChange: (text: string) => void;
  onClearSearch: () => void;
  onSortChange: (sort: EntrySort) => void;
}

/** One large search box and the sort menu (spec 0044, AC-5 and AC-8). */
export function LibraryToolbar({ searchText, sort, isEditor, onSearchTextChange, onClearSearch, onSortChange }: LibraryToolbarProps) {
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
      {isEditor && (
        <Select value={sort} onValueChange={(next) => onSortChange(next as EntrySort)}>
          <SelectTrigger aria-label="Sort by" className="h-11 w-40 shrink-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {SORTS.map((s) => (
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
