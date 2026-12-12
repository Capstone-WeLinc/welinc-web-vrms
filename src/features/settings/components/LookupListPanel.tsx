import { useState } from 'react';
import { ListTree } from 'lucide-react';
import { confirm } from '../../../components/shared/confirm/confirm';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { createLookupValue, updateLookupValue, type LookupValue } from '../../../lib/api/vrmsConfigApi';
import { activeColumn } from './activeColumn';
import { LookupCard, LookupName, type LookupPanelProps } from './LookupCard';
import { LookupNameDialog } from './LookupNameDialog';

const COLUMNS: Column<LookupValue>[] = [
  { id: 'name', header: 'Name', mobile: 'title', cell: (v) => <LookupName name={v.name} /> },
  activeColumn(),
];

type DialogState = { value: LookupValue | null; key: number } | null;

interface LookupListPanelProps extends LookupPanelProps<LookupValue> {
  /** The list's key on the server, such as `vehicle_type`. */
  list: string;
  /** Shown as the section title, such as "Vehicle types". */
  title: string;
  /** One line on where the list is used. */
  help: string;
  /** What one value is called, for buttons and messages: "vehicle type". */
  noun: string;
  /** Said when deactivating: what stays and what leaves. */
  deactivateNote?: string;
  /** The list comes from another system: rows only, with no New and no row menu. */
  readOnly?: boolean;
}

/**
 * One generic lookup list: every value with add, rename, deactivate and reactivate (spec 0016,
 * AC-20). Values are never deleted. Each change shows in Settings > Change history.
 */
export function LookupListPanel({ list, title, help, noun, deactivateNote, readOnly = false, ...panel }: LookupListPanelProps) {
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openDialog = (value: LookupValue | null) => {
    setDialog({ value, key: Date.now() });
    setDialogOpen(true);
  };

  const save = async (value: LookupValue | null, name: string) => {
    if (value) await updateLookupValue(list, value.id, { name });
    else await createLookupValue(list, name);
    setDialogOpen(false);
    // A new value goes to the end, so a folded list opens to show it
    if (!value) panel.onExpanded(true);
    showToast(value ? `Renamed to ${name}.` : `${name} added.`, 'success');
    await panel.load.refresh();
  };

  const toggleActive = async (value: LookupValue) => {
    if (value.isActive) {
      const ok = await confirm({
        title: `Deactivate ${value.name}?`,
        description: deactivateNote,
        confirmText: 'Deactivate',
        tone: 'destructive',
      });
      if (!ok) return;
    }
    try {
      await updateLookupValue(list, value.id, { isActive: !value.isActive });
      showToast(value.isActive ? `${value.name} deactivated.` : `${value.name} reactivated.`, 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, `Couldn’t update the ${noun}.`), 'error');
    }
    await panel.load.refresh();
  };

  const rowActions = (value: LookupValue): RowAction[] => [
    { label: 'Rename', onSelect: () => openDialog(value) },
    { label: value.isActive ? 'Deactivate' : 'Reactivate', destructive: value.isActive, onSelect: () => void toggleActive(value) },
  ];

  return (
    <LookupCard
      {...panel}
      id={list}
      title={title}
      help={help}
      noun={noun}
      onNew={readOnly ? undefined : () => openDialog(null)}
      columns={COLUMNS}
      getRowId={(v) => v.id}
      rowActions={readOnly ? undefined : rowActions}
      rowActionsLabel={(v) => `Actions for ${v.name}`}
      empty={{ title: `No ${title.toLowerCase()} yet.`, description: readOnly ? help : `Add a ${noun} to start the list.`, icon: ListTree }}
    >
      {dialog && (
        <LookupNameDialog
          key={dialog.key}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={dialog.value ? `Rename ${dialog.value.name}` : `New ${noun}`}
          submitLabel={dialog.value ? 'Save name' : `Add ${noun}`}
          initialName={dialog.value?.name ?? ''}
          onSubmit={(name) => save(dialog.value, name)}
        />
      )}
    </LookupCard>
  );
}
