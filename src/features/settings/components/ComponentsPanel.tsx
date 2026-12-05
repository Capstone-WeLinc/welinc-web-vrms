import { useId, useState } from 'react';
import { Plus, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { confirm } from '../../../components/shared/confirm/confirm';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { DetailSection } from '../../../components/shared/DetailSection';
import { StatusBadge } from '../../../components/shared/StatusBadge';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { createComponent, getComponents, updateComponent, type KnowledgeComponent } from '../../../lib/api/knowledgeLookupsApi';
import { useCategories } from '../../knowledge-base/hooks/useKnowledgeData';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { LookupNameDialog } from './LookupNameDialog';

const COLUMNS: Column<KnowledgeComponent>[] = [
  { id: 'name', header: 'Name', mobile: 'title', cell: (c) => <span className="font-medium wrap-anywhere">{c.name}</span> },
  { id: 'system', header: 'System', mobile: 'subtitle', cell: (c) => <span className="text-muted-foreground">{c.categoryName}</span> },
  { id: 'entries', header: 'Guides', align: 'end', cell: (c) => <span className="tabular-nums">{c.entryCount}</span> },
  { id: 'status', header: 'Status', mobile: 'badge', cell: (c) => <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} /> },
];

type DialogState = { component: KnowledgeComponent | null; key: number } | null;

/** Components within each system (spec 0044, AC-42). Only the knowledge base uses them. */
export function ComponentsPanel() {
  const { showToast } = useToast();
  const components = useLoad('components', getComponents, 'Components didn’t load.');
  const systems = useCategories();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [systemId, setSystemId] = useState('');
  const systemFieldId = useId();
  // Grouped by system, keeping the server's order inside each.
  const rows = [...(components.data ?? [])].sort((a, b) => a.categoryName.localeCompare(b.categoryName) || a.sortOrder - b.sortOrder);

  const openDialog = (component: KnowledgeComponent | null) => {
    setSystemId('');
    setDialog({ component, key: Date.now() });
    setDialogOpen(true);
  };

  const save = async (component: KnowledgeComponent | null, name: string) => {
    try {
      if (component) await updateComponent(component.id, { name }, component.updatedAt);
      else await createComponent(systemId, name);
    } catch (err) {
      await components.refresh();
      throw err;
    }
    setDialogOpen(false);
    showToast(component ? `Renamed to ${name}.` : `${name} added.`, 'success');
    await components.refresh();
  };

  const patch = async (component: KnowledgeComponent, change: Parameters<typeof updateComponent>[1], done: string) => {
    try {
      await updateComponent(component.id, change, component.updatedAt);
      showToast(done, 'success');
    } catch (err) {
      // Also how "Move or clear its N guides first." reaches the user.
      showToast(getApiErrorMessage(err, 'Couldn’t update the component.'), 'error');
    }
    await components.refresh();
  };

  const toggleActive = async (component: KnowledgeComponent) => {
    if (component.isActive) {
      const ok = await confirm({
        title: `Deactivate ${component.name}?`,
        description: 'It leaves the guide editor’s component list.',
        confirmText: 'Deactivate',
        tone: 'destructive',
      });
      if (!ok) return;
    }
    await patch(component, { isActive: !component.isActive }, `${component.name} ${component.isActive ? 'deactivated' : 'reactivated'}.`);
  };

  const rowActions = (component: KnowledgeComponent): RowAction[] => {
    const siblings = rows.filter((c) => c.categoryId === component.categoryId);
    const index = siblings.findIndex((c) => c.id === component.id);
    const above = siblings[index - 1];
    const below = siblings[index + 1];
    return [
      { label: 'Rename', onSelect: () => openDialog(component) },
      ...(above ? [{ label: 'Move up', onSelect: () => void patch(component, { sortOrder: above.sortOrder }, `${component.name} moved up.`) }] : []),
      ...(below ? [{ label: 'Move down', onSelect: () => void patch(component, { sortOrder: below.sortOrder }, `${component.name} moved down.`) }] : []),
      { label: component.isActive ? 'Deactivate' : 'Reactivate', destructive: component.isActive, onSelect: () => void toggleActive(component) },
    ];
  };

  return (
    <DetailSection
      title="Components"
      action={
        <Button onClick={() => openDialog(null)}>
          <Plus aria-hidden="true" />
          New component
        </Button>
      }
    >
      <DataTable
        errorKind="page"
        columns={COLUMNS}
        rows={rows}
        getRowId={(c) => c.id}
        state={components.state}
        onRetry={components.retry}
        errorMessage={components.errorMessage}
        label="Components"
        rowActions={rowActions}
        rowActionsLabel={(c) => `Actions for ${c.name}`}
        empty={{ title: 'No components yet.', description: 'Add parts of a system, like Brake pads under Brakes.', icon: Wrench }}
      />
      {dialog && (
        <LookupNameDialog
          key={dialog.key}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={dialog.component ? `Rename ${dialog.component.name}` : 'New component'}
          submitLabel={dialog.component ? 'Save name' : 'Add component'}
          initialName={dialog.component?.name ?? ''}
          validate={(name) => {
            if (!dialog.component && !systemId) return 'Choose a system first.';
            return name.length < 2 || name.length > 50 ? 'Name must be 2 to 50 characters.' : null;
          }}
          onSubmit={(name) => save(dialog.component, name)}
        >
          {!dialog.component && (
            <Field>
              <FieldLabel htmlFor={systemFieldId}>System</FieldLabel>
              <Select value={systemId} onValueChange={setSystemId}>
                <SelectTrigger id={systemFieldId} className="w-full">
                  <SelectValue placeholder="Choose a system" />
                </SelectTrigger>
                <SelectContent>
                  {(systems.data ?? []).map((system) => (
                    <SelectItem key={system.id} value={system.id}>
                      {system.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        </LookupNameDialog>
      )}
    </DetailSection>
  );
}
