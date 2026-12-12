import { useId, useState } from 'react';
import { Wrench } from 'lucide-react';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { confirm } from '../../../components/shared/confirm/confirm';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { createComponent, updateComponent, type KnowledgeComponent } from '../../../lib/api/knowledgeLookupsApi';
import { useCategories } from '../../knowledge-base/hooks/useKnowledgeData';
import { activeColumn } from './activeColumn';
import { LookupCard, LookupName, type LookupPanelProps } from './LookupCard';
import { LookupNameDialog } from './LookupNameDialog';
import { guidesText } from '../lib/lookupRows';

const COLUMNS: Column<KnowledgeComponent>[] = [
  { id: 'name', header: 'Name', mobile: 'title', cell: (c) => <LookupName name={c.name} detail={`${c.categoryName} · ${guidesText(c.entryCount)}`} /> },
  { id: 'system', header: 'System', mobile: 'hidden', cell: (c) => <span className="text-muted-foreground">{c.categoryName}</span> },
  { id: 'entries', header: 'Guides', mobile: 'hidden', align: 'end', cell: (c) => <span className="tabular-nums">{c.entryCount}</span> },
  activeColumn(),
];

type DialogState = { component: KnowledgeComponent | null; key: number } | null;

/** Components within each system (spec 0044, AC-42). Only the knowledge base uses them. */
export function ComponentsPanel(panel: LookupPanelProps<KnowledgeComponent>) {
  const { showToast } = useToast();
  const systems = useCategories();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [systemId, setSystemId] = useState('');
  const systemFieldId = useId();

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
      await panel.load.refresh();
      throw err;
    }
    setDialogOpen(false);
    // So a folded list doesn't hide it
    if (!component) panel.onExpanded(true);
    showToast(component ? `Renamed to ${name}.` : `${name} added.`, 'success');
    await panel.load.refresh();
  };

  const patch = async (component: KnowledgeComponent, change: Parameters<typeof updateComponent>[1], done: string) => {
    try {
      await updateComponent(component.id, change, component.updatedAt);
      showToast(done, 'success');
    } catch (err) {
      // Also how "Move or clear its N guides first." reaches the user.
      showToast(getApiErrorMessage(err, 'Couldn’t update the component.'), 'error');
    }
    await panel.load.refresh();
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
    const siblings = (panel.load.data ?? []).filter((c) => c.categoryId === component.categoryId);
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
    <LookupCard
      {...panel}
      id="components"
      title="Components"
      help="The parts of each system, for knowledge base guides."
      noun="component"
      onNew={() => openDialog(null)}
      columns={COLUMNS}
      getRowId={(c) => c.id}
      rowActions={rowActions}
      rowActionsLabel={(c) => `Actions for ${c.name}`}
      empty={{ title: 'No components yet.', description: 'Add parts of a system, like Brake pads under Brakes.', icon: Wrench }}
    >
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
    </LookupCard>
  );
}
