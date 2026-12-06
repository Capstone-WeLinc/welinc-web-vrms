import { useState } from 'react';
import { Languages, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { confirm } from '../../../components/shared/confirm/confirm';
import { DataTable } from '../../../components/shared/data-table/DataTable';
import type { Column, RowAction } from '../../../components/shared/data-table/types';
import { DetailSection } from '../../../components/shared/DetailSection';
import { useToast } from '../../../context/toast';
import { getApiErrorMessage } from '../../../lib/api/errors';
import { createSynonymGroup, deleteSynonymGroup, getSynonyms, updateSynonymGroup, type SynonymGroup } from '../../../lib/api/knowledgeLookupsApi';
import { useLoad } from '../../knowledge-base/hooks/useLoad';
import { parseWords, wordsProblem } from '../lib/synonyms';
import { LookupNameDialog } from './LookupNameDialog';

const COLUMNS: Column<SynonymGroup>[] = [
  { id: 'words', header: 'Words that mean the same', mobile: 'title', cell: (g) => <span className="wrap-anywhere">{g.words.join(', ')}</span> },
];

type DialogState = { group: SynonymGroup | null; key: number } | null;

/** Search words (spec 0044, AC-12): a search for one word of a group finds all of them. */
export function SynonymsPanel() {
  const { showToast } = useToast();
  const groups = useLoad('synonyms', getSynonyms, 'Search words didn’t load.');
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
      await groups.refresh();
      throw err;
    }
    setDialogOpen(false);
    showToast(group ? 'Search words saved.' : 'Search words added.', 'success');
    await groups.refresh();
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
    await groups.refresh();
  };

  const rowActions = (group: SynonymGroup): RowAction[] => [
    { label: 'Edit', onSelect: () => openDialog(group) },
    { label: 'Delete', destructive: true, onSelect: () => void remove(group) },
  ];

  return (
    <DetailSection
      title="Search words"
      action={
        <Button onClick={() => openDialog(null)}>
          <Plus aria-hidden="true" />
          New group
        </Button>
      }
    >
      <DataTable
        errorKind="page"
        columns={COLUMNS}
        rows={groups.data ?? []}
        getRowId={(g) => g.id}
        state={groups.state}
        onRetry={groups.retry}
        errorMessage={groups.errorMessage}
        label="Search words"
        rowActions={rowActions}
        rowActionsLabel={(g) => `Actions for ${g.words.join(', ')}`}
        empty={{ title: 'No search words yet.', description: 'Add words that mean the same, like preno and brakes.', icon: Languages }}
      />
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
    </DetailSection>
  );
}
