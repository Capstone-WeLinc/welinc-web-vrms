import { useState } from 'react';
import { FileText } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { confirm } from '@/components/shared/confirm/confirm';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { MoreMenu } from '@/components/shared/MoreMenu';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { showToast } from '@/context/toast';
import { getApiErrorMessage } from '@/lib/api/errors';
import { copySavedReport, deleteSavedReport, updateSavedReport, type SavedReport } from '@/lib/api/reportsApi';
import type { useSavedReports } from '../hooks/useSavedReports';
import { searchReports } from '../lib/reports';
import { RenameReportDialog } from './RenameReportDialog';

interface Props {
  saved: ReturnType<typeof useSavedReports>;
  search: string;
  onClearSearch: () => void;
  /** A deleted report takes its subscriptions with it */
  onDeleted: () => void;
}

/** Spec 0041, AC-29: the saved reports view, each row marked Shared or Only you, with its ⋮ menu. */
export function SavedReportList({ saved, search, onClearSearch, onDeleted }: Props) {
  const { items, error, reload } = saved;
  const [renaming, setRenaming] = useState<SavedReport | null>(null);
  const navigate = useNavigate();

  if (error) return <ErrorState kind="tile" subject="list" message={error} onRetry={reload} />;
  if (!items) return <Skeleton className="m-2 h-24" />;
  if (items.length === 0) {
    return <EmptyState icon={FileText} title="No saved reports yet" description="Open a report, set it up, then choose Save." />;
  }
  const shown = searchReports(items, search);
  if (shown.length === 0) {
    return (
      <EmptyState
        title="No reports match"
        action={
          <Button variant="outline" onClick={onClearSearch}>
            Clear search
          </Button>
        }
      />
    );
  }

  const path = (item: SavedReport) => `/reports/${item.reportKey}?saved=${item.id}`;
  const act = async (work: () => Promise<unknown>, done: string, failed: string) => {
    try {
      await work();
      showToast(done, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, failed), 'error');
    }
    reload();
  };

  const remove = async (item: SavedReport) => {
    const ok = await confirm({
      title: `Delete ${item.name}?`,
      description: item.shared ? 'Everyone loses it, and subscriptions to it stop.' : 'Your subscriptions to it stop too.',
      confirmText: 'Delete',
      tone: 'destructive',
    });
    if (!ok) return;
    await act(() => deleteSavedReport(item.id), 'Report deleted.', 'The report was not deleted.');
    onDeleted();
  };

  return (
    <>
      <ul>
        {shown.map((item) => (
          <li key={item.id} className="flex items-center gap-1 rounded-lg pr-1 hover:bg-muted">
            <Link to={path(item)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card shadow-card">
                <FileText aria-hidden="true" className="size-4 text-primary" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-foreground">{item.name}</span>
                <span className="block truncate text-small text-muted-foreground">Based on {item.reportTitle}</span>
              </span>
              <span className="shrink-0 text-caption text-muted-foreground">{item.shared ? 'Shared' : 'Only you'}</span>
            </Link>
            <MoreMenu label={`More actions for ${item.name}`}>
              <DropdownMenuItem onSelect={() => void navigate(path(item))}>Open</DropdownMenuItem>
              {item.canEdit && <DropdownMenuItem onSelect={() => setRenaming(item)}>Rename</DropdownMenuItem>}
              {item.canEdit && (
                <DropdownMenuItem
                  onSelect={() =>
                    void act(
                      () => updateSavedReport(item.id, { lastUpdatedAt: item.updatedAt, shared: !item.shared }),
                      item.shared ? 'Only you can see it now.' : 'Everyone who can open Reports can see it.',
                      'Sharing was not changed.',
                    )
                  }
                >
                  {item.shared ? 'Unshare' : 'Share'}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => void act(() => copySavedReport(item.id), 'Copy saved.', 'The copy was not saved.')}>Copy</DropdownMenuItem>
              {item.canEdit && (
                <DropdownMenuItem variant="destructive" onSelect={() => void remove(item)}>
                  Delete
                </DropdownMenuItem>
              )}
            </MoreMenu>
          </li>
        ))}
      </ul>
      {renaming && <RenameReportDialog report={renaming} onClose={() => setRenaming(null)} onSaved={reload} />}
    </>
  );
}
