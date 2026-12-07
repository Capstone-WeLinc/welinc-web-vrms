import { ChevronDown, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

interface Props {
  /** A saved report is open: Save becomes a menu */
  saved: boolean;
  canEdit: boolean;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onSaveChanges: () => void;
  onDiscard: () => void;
}

/** Save for a ready made report; for a saved one, a menu with Save changes, Save as new and Discard. */
export function SaveMenu({ saved, canEdit, dirty, saving, onSave, onSaveChanges, onDiscard }: Props) {
  if (!saved) {
    return (
      <Button variant="outline" onClick={onSave}>
        <FileText aria-hidden="true" />
        Save
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={saving}>
          <FileText aria-hidden="true" />
          Save
          <ChevronDown aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={!canEdit || !dirty} onSelect={onSaveChanges}>
          Save changes
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onSave}>Save as new</DropdownMenuItem>
        <DropdownMenuItem disabled={!dirty} onSelect={onDiscard}>
          Discard changes
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
