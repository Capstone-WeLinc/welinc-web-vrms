import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GoToPageInput } from '../GoToPageInput';
import { lastPage, type PaginationState } from './types';

type PaginationProps = PaginationState & {
  previousText?: string;
  nextText?: string;
};

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
  previousText = 'Previous',
  nextText = 'Next',
  pageInfo = (current, last) => `Page ${current} of ${last}`,
  hideGoTo = false,
  hideWhenSingle = false,
  note,
}: PaginationProps) {
  const last = lastPage(total, pageSize);

  if (hideWhenSingle && last === 1) {
    return (
      <div className="flex items-center gap-4 border-t border-border px-4 py-3">
        <p className="text-small text-muted-foreground tabular-nums">{pageInfo(page, last)}</p>
        {note}
      </div>
    );
  }

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
      <div className="flex min-w-0 items-center gap-4">
        <p className="text-body text-muted-foreground tabular-nums">{pageInfo(page, last)}</p>
        {note}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!hideGoTo && <GoToPageInput currentPage={page} totalPages={last} onPageChange={onPageChange} />}
        <Button
          variant="outline"
          size="touch"
          className="md:h-9 md:px-3 md:text-body"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          {previousText}
        </Button>
        <Button
          variant="outline"
          size="touch"
          className="md:h-9 md:px-3 md:text-body"
          disabled={page >= last}
          onClick={() => onPageChange(page + 1)}
        >
          {nextText}
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  );
}
