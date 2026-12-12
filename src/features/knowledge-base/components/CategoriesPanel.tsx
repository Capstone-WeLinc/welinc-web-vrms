import { useState } from 'react';
import { FolderTree } from 'lucide-react';
import { confirm } from '../../../components/shared/confirm/confirm';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage, getConflictCode } from '../../../lib/api/errors';
import { updateCategory, type IssueCategory } from '../../../lib/api/knowledgeApi';
import { CategoryDialog } from './CategoryDialog';
import { activeColumn } from '../../settings/components/activeColumn';
import { LookupCard, LookupName, type LookupPanelProps } from '../../settings/components/LookupCard';
import { categoryDetail } from '../../settings/lib/lookupRows';

const countFormat = new Intl.NumberFormat('en-PH');

const COLUMNS: Column<IssueCategory>[] = [
  { id: 'name', header: 'Name', mobile: 'title', cell: (c) => <LookupName name={c.name} detail={categoryDetail(c)} /> },
  {
    id: 'description',
    header: 'Description',
    mobile: 'hidden',
    cell: (c) => <span className="text-muted-foreground">{c.description ?? '—'}</span>,
  },
  // Spec 0030, AC-4
  {
    id: 'fixHours',
    header: 'Fix time',
    mobile: 'hidden',
    align: 'end',
    cell: (c) => <span className="tabular-nums">{c.fixHours == null ? '—' : `${countFormat.format(c.fixHours)} h`}</span>,
  },
  { id: 'entries', header: 'Guides', mobile: 'hidden', align: 'end', cell: (c) => <span className="tabular-nums">{countFormat.format(c.entryCount)}</span> },
  activeColumn(),
];

type DialogState = { category: IssueCategory | null; key: number } | null;

/**
 * Every category in sortOrder, with edit, reorder and deactivate (spec 0007, AC-22, AC-23). Lives in
 * the Settings hub's Lookup lists section since spec 0012 (AC-25).
 */
export function CategoriesPanel(panel: LookupPanelProps<IssueCategory>) {
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  // Moving goes by the whole list, also while a search narrows it
  const all = panel.load.data ?? [];

  const openDialog = (category: IssueCategory | null) => {
    setDialog({ category, key: Date.now() });
    setDialogOpen(true);
  };

  const patch = async (category: IssueCategory, change: Parameters<typeof updateCategory>[1], done: string) => {
    try {
      await updateCategory(category.id, change, category.updatedAt);
      showToast(done, 'success');
    } catch (err) {
      showToast(
        getConflictCode(err) === 'STALE'
          ? 'Someone else changed this category. Showing the latest list.'
          : getApiErrorMessage(err, 'Couldn’t update the category.'),
        'error',
      );
    }
    await panel.load.refresh();
  };

  const toggleActive = async (category: IssueCategory) => {
    if (category.isActive) {
      const ok = await confirm({
        title: `Deactivate ${category.name}?`,
        description: 'It leaves the repair form and the library chips. Tickets and guides that use it keep it.',
        confirmText: 'Deactivate',
        tone: 'destructive',
      });
      if (!ok) return;
    }
    await patch(category, { isActive: !category.isActive }, category.isActive ? 'Category deactivated' : 'Category reactivated');
  };

  const rowActions = (category: IssueCategory): RowAction[] => {
    const index = all.findIndex((c) => c.id === category.id);
    const above = all[index - 1];
    const below = all[index + 1];
    return [
      { label: 'Edit', onSelect: () => openDialog(category) },
      ...(above ? [{ label: 'Move up', onSelect: () => void patch(category, { sortOrder: above.sortOrder }, 'Category moved up') }] : []),
      ...(below ? [{ label: 'Move down', onSelect: () => void patch(category, { sortOrder: below.sortOrder }, 'Category moved down') }] : []),
      {
        label: category.isActive ? 'Deactivate' : 'Reactivate',
        destructive: category.isActive,
        onSelect: () => void toggleActive(category),
      },
    ];
  };

  return (
    <LookupCard
      {...panel}
      id="issue-categories"
      title="Issue categories"
      help="What an issue is filed under. The fix time helps set due dates."
      noun="category"
      onNew={() => openDialog(null)}
      columns={COLUMNS}
      getRowId={(c) => c.id}
      rowActions={rowActions}
      rowActionsLabel={(c) => `Actions for ${c.name}`}
      empty={{ title: 'No categories yet.', description: 'Add one to start grouping issues and guides.', icon: FolderTree }}
    >
      {dialog && (
        <CategoryDialog
          key={dialog.key}
          category={dialog.category}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSaved={() => {
            if (!dialog.category) panel.onExpanded(true);
            void panel.load.refresh();
          }}
          onReload={panel.load.retry}
        />
      )}
    </LookupCard>
  );
}
