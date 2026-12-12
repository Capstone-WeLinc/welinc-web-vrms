import { useState } from 'react';
import { Languages } from 'lucide-react';
import { confirm } from '../../../components/shared/confirm/confirm';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { createSynonymGroup, deleteSynonymGroup, updateSynonymGroup, type SynonymGroup } from '../../../lib/api/knowledgeLookupsApi';
import { parseWords, wordsProblem } from '../lib/synonyms';
import { LookupCard, LookupName, type LookupPanelProps } from './LookupCard';
import { LookupNameDialog } from './LookupNameDialog';

const COLUMNS: Column<SynonymGroup>[] = [
  { id: 'words', header: 'Words that mean the same', mobile: 'title', cell: (g) => <LookupName name={g.words.join(', ')} /> },
];

type DialogState = { group: SynonymGroup | null; key: number } | null;

/** Search words (spec 0044, AC-12): a search for one word of a group finds all of them. */
export function SynonymsPanel(panel: LookupPanelProps<SynonymGroup>) {
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const openDialog = (group: SynonymGroup | null) => {
    setDialog({ group, key: Date.now() });
    setDialogOpen(true);
  };

  const save = async (group: SynonymGroup | null, text: string) => {
    const words = parseWords(text);
    try {
      if (group) await updateSynonymGroup(group.id, words, group.updatedAt);
      else await createSynonymGroup(words);
    } catch (err) {
      await panel.load.refresh();
      throw err;
    }
    setDialogOpen(false);
    if (!group) panel.onExpanded(true);
    showToast(group ? 'Search words saved.' : 'Search words added.', 'success');
    await panel.load.refresh();
  };

  const remove = async (group: SynonymGroup) => {
    const ok = await confirm({
      title: 'Delete this group?',
      description: `A search stops treating these as the same: ${group.words.join(', ')}.`,
      confirmText: 'Delete',
      tone: 'destructive',
    });
    if (!ok) return;
    try {
      await deleteSynonymGroup(group.id);
      showToast('Search words deleted.', 'success');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Couldn’t delete the group.'), 'error');
    }
    await panel.load.refresh();
  };

  const rowActions = (group: SynonymGroup): RowAction[] => [
    { label: 'Edit', onSelect: () => openDialog(group) },
    { label: 'Delete', destructive: true, onSelect: () => void remove(group) },
  ];

  return (
    <LookupCard
      {...panel}
      id="search-words"
      title="Search words"
      help="A knowledge base search for one word finds the others in its group."
      noun="group"
      onNew={() => openDialog(null)}
      columns={COLUMNS}
      getRowId={(g) => g.id}
      rowActions={rowActions}
      rowActionsLabel={(g) => `Actions for ${g.words.join(', ')}`}
      empty={{ title: 'No search words yet.', description: 'Add words that mean the same, like preno and brakes.', icon: Languages }}
    >
      {dialog && (
        <LookupNameDialog
          key={dialog.key}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={dialog.group ? 'Edit search words' : 'New search word group'}
          submitLabel={dialog.group ? 'Save words' : 'Add group'}
          label="Words, separated by commas"
          validate={wordsProblem}
          initialName={dialog.group?.words.join(', ') ?? ''}
          onSubmit={(text) => save(dialog.group, text)}
        />
      )}
    </LookupCard>
  );
}
